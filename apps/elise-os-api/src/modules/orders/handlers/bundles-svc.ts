import { Effect } from "effect";
import { parseId } from "@repo/core";
import { addOrderVersion, insertBundleLines, listBundleLines, loadPriceData, lockOrder } from "@repo/db";
import { lineNet, orderTotal, type PriceData, resolveBundle, type Sale, type Sku } from "@repo/pos";

import type { OrderBundle, SellBundleBody } from "@repo/contracts";
import type { StaffContext, TerminalRef, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { dbQuery, NotFound, Refused } from "#/lib/effect-runner";
import { priceRefused } from "#/lib/price-refusals";
import { toLine } from "#/lib/order-reads";
import { type WriteError, writeQuery } from "#/lib/write-query";

import { checkCustomer, rule, soldSku } from "./line-checks";
import { recordAddedLinesSvc } from "./line-hooks";
import { customerOf, saleOf } from "./lines-svc";
import { orderTakingLines } from "./linked-order";

type BundleRow = Omit<Parameters<typeof toLine>[0], "modifiers">;

export type BundleLine = {
  readonly id: string;
  readonly skuId: string;
  readonly quantity: number;
  readonly standardPrice: number;
  readonly unitPrice: number;
  readonly priceRowId: string;
  readonly pricing: "fixed" | "share";
  readonly net: number;
};

// -----
// Sold online, the server prices the bundle and the client names each line.
// Sold offline, the device's lines stand as it showed them.
// -----
export type BundleSale = Omit<SellBundleBody, "lineIds"> &
  ({ readonly lineIds: readonly string[] } | { readonly lines: readonly BundleLine[]; readonly flags: string[] });

const pricedLines = (
  sale: Sale,
  data: PriceData,
  { lineIds, quantity }: Pick<SellBundleBody, "quantity"> & { readonly lineIds: readonly string[] },
): Effect.Effect<readonly BundleLine[], NotFound | Refused> => {
  const resolved = resolveBundle(sale, data);
  if ("refused" in resolved) return Effect.fail(priceRefused(resolved.refused));
  if (lineIds.length !== resolved.lines.length) {
    const message = "A bundle takes one line ID for each component";
    return Effect.fail(new Refused({ status: 422, code: "BUNDLE_LINE_IDS", message }));
  }
  const lines = resolved.lines.map(({ amount, quantity: each, ...line }, index) => ({
    ...line,
    id: lineIds[index] ?? "",
    quantity: each * quantity,
    net: lineNet(amount, [], quantity),
  }));
  return Effect.succeed(lines);
};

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
  body: BundleSale,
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
    const flags = "lines" in body ? body.flags : undefined;
    const sku = yield* soldSku(data, sale, flags);
    const bundleLines = "lines" in body ? body.lines : yield* pricedLines(sale, data, body);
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
      terminalId: terminal.id,
      bundleId: body.id,
      bundleSkuId: sku.id,
      bundleAllOrNothing: allOrNothing,
    };
    const parts: Sku[] = [];
    const rows: (BundleRow & { readonly orderId: string; readonly requestedOrderId: string })[] = [];
    for (const { id, skuId, pricing, ...sold } of bundleLines) {
      const part = data.skus.get(parseId<"Sku">(skuId));
      if (part === undefined) return yield* new NotFound();
      if (part.archived && flags !== undefined) yield* rule(priceRefused("sku_archived"), flags);
      parts.push(part);
      const lineId = parseId<"OrderLine">(id);
      rows.push({
        ...shared,
        ...sold,
        id: lineId,
        skuId: part.id,
        taxClassId: part.taxClassId,
        bundlePricing: pricing,
      });
    }
    yield* checkCustomer([sku, ...parts], customer?.kind ?? null, flags);
    yield* writeQuery(() => insertBundleLines(tx, tenantId, rows));
    const lineIds = rows.map((row) => row.id);
    yield* recordAddedLinesSvc(deps, tx, { terminal, staff, orderId: order.id, lineIds });
    yield* dbQuery(() => addOrderVersion(tx, tenantId, orderIdTaking));
    const saved = yield* dbQuery(() => listBundleLines(tx, tenantId, body.id));
    return toOrderBundle(body.id, sku.id, allOrNothing, saved);
  });
