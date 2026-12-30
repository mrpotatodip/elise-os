import { Effect } from "effect";
import { parseId } from "@repo/core";
import { addOrderVersion, insertBundleLines, listBundleLines, loadPriceData, lockOrder } from "@repo/db";
import { lineNet, orderTotal, resolveBundle, type Sku } from "@repo/pos";

import type { OrderBundle, SellBundleBody } from "@repo/contracts";
import type { StaffContext, TerminalRef, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { dbQuery, NotFound, Refused } from "#/lib/effect-runner";
import { priceRefused } from "#/lib/price-refusals";
import { toLine } from "#/lib/order-reads";
import { type WriteError, writeQuery } from "#/lib/write-query";

import { checkCustomer, soldSku } from "./line-checks";
import { customerOf, saleOf } from "./lines-svc";
import { orderTakingLines } from "./linked-order";

type BundleRow = Omit<Parameters<typeof toLine>[0], "modifiers">;

const toOrderBundle = (id: string, skuId: string, allOrNothing: boolean, rows: readonly BundleRow[]): OrderBundle => ({
  id,
  skuId,
  allOrNothing,
  total: orderTotal(rows),
  lines: rows
    .toSorted((left, right) => left.id.localeCompare(right.id))
    .map((row) => toLine({ ...row, modifiers: [] })),
});

const resent = (rows: Awaited<ReturnType<typeof listBundleLines>>, orderId: string) => {
  const [first] = rows;
  if (first === undefined) return null;
  const { bundleId, bundleSkuId, bundleAllOrNothing } = first;
  if (first.requestedOrderId !== orderId || bundleId === null || bundleSkuId === null || bundleAllOrNothing === null) {
    return Effect.fail(new Refused({ status: 409, code: "ORDER_BUNDLE_ID_TAKEN", message: "A bundle has this ID" }));
  }
  return Effect.succeed(toOrderBundle(bundleId, bundleSkuId, bundleAllOrNothing, rows));
};

export const sellBundleSvc = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  staff: StaffContext,
  orderId: string,
  body: SellBundleBody,
): Effect.Effect<OrderBundle, WriteError> =>
  Effect.gen(function* () {
    const { tenantId, storeId } = terminal;
    const order = yield* dbQuery(() => lockOrder(tx, tenantId, storeId, orderId));
    if (order === null) return yield* new NotFound();
    const sent = resent(yield* dbQuery(() => listBundleLines(tx, tenantId, body.id)), order.id);
    if (sent !== null) return yield* sent;
    const customer = yield* customerOf(tx, terminal, order);
    const sale = yield* saleOf(deps, tx, terminal, order, customer, body);
    const data = yield* dbQuery(() => loadPriceData(tx, tenantId, storeId));
    const sku = yield* soldSku(data, sale);
    const resolved = resolveBundle(sale, data);
    if ("refused" in resolved) return yield* priceRefused(resolved.refused);
    if (body.lineIds.length !== resolved.lines.length) {
      const message = "A bundle takes one line ID for each component";
      return yield* new Refused({ status: 422, code: "BUNDLE_LINE_IDS", message });
    }
    const allOrNothing = data.bundles.get(sku.id)?.allOrNothing === true;
    const orderIdTaking = yield* orderTakingLines(deps, tx, terminal, staff, order);
    const shared = {
      orderId: orderIdTaking,
      status: "active" as const,
      voidReason: null,
      requestedOrderId: order.id,
      splitFromLineId: null,
      priceDataVersion: body.priceDataVersion,
      note: body.note ?? null,
      serviceTime: body.serviceTime === undefined ? null : new Date(body.serviceTime),
      postedBy: staff.staffId,
      postedAt: new Date(deps.now()),
      bundleId: body.id,
      bundleSkuId: sku.id,
      bundleAllOrNothing: allOrNothing,
    };
    const parts: Sku[] = [];
    const rows: (BundleRow & { readonly orderId: string; readonly requestedOrderId: string })[] = [];
    for (const [index, line] of resolved.lines.entries()) {
      const part = data.skus.get(line.skuId);
      if (part === undefined) return yield* new NotFound();
      parts.push(part);
      rows.push({
        ...shared,
        id: parseId<"OrderLine">(body.lineIds[index] ?? ""),
        skuId: line.skuId,
        quantity: line.quantity * body.quantity,
        taxClassId: part.taxClassId,
        standardPrice: line.standardPrice,
        unitPrice: line.unitPrice,
        priceRowId: line.priceRowId,
        net: lineNet(line.amount, [], body.quantity),
        bundlePricing: line.pricing,
      });
    }
    yield* checkCustomer([sku, ...parts], customer?.kind ?? null);
    yield* writeQuery(() => insertBundleLines(tx, tenantId, rows));
    yield* dbQuery(() => addOrderVersion(tx, tenantId, orderIdTaking));
    return toOrderBundle(body.id, sku.id, allOrNothing, rows);
  });
