import { Effect } from "effect";
import { parseId, parseInstant, parseLocalTime, parseTimeZone } from "@repo/core";
import {
  addOrderVersion,
  findOrderCustomer,
  findOrderLine,
  findStore,
  insertOrderLine,
  loadPriceData,
  lockOrder,
} from "@repo/db";
import { lineNet, type Sale } from "@repo/pos";

import type { AddOrderLineBody, OrderLine } from "@repo/contracts";
import type { NewLineModifier, StaffContext, TerminalRef, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, NotFound, Refused } from "#/lib/effect-runner";
import { type LineRow, type OrderRow, toLine } from "#/lib/order-reads";
import { type WriteError, writeQuery } from "#/lib/write-query";

import { checkCustomer, choicePrice, keptPrice, linePrice, pickedSkus, sellableSku } from "./line-checks";
import { recordAddedLinesSvc } from "./line-hooks";
import { orderTakingLines } from "./linked-order";

type Customer = Awaited<ReturnType<typeof findOrderCustomer>>;

export const customerOf = (tx: Tx, terminal: TerminalRef, order: OrderRow): Effect.Effect<Customer, DbError> => {
  const { customerId } = order;
  if (customerId === null) return Effect.succeed(null);
  return dbQuery(() => findOrderCustomer(tx, terminal.tenantId, customerId));
};

export const saleOf = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  order: OrderRow,
  customer: Customer,
  body: Pick<AddOrderLineBody, "skuId" | "serviceTime">,
): Effect.Effect<Sale, DbError | NotFound> =>
  Effect.gen(function* () {
    const { tenantId, storeId } = terminal;
    const store = yield* dbQuery(() => findStore(tx, tenantId, [storeId], storeId));
    if (store === null) return yield* new NotFound();
    const groupId = customer?.groupId ?? null;
    return {
      skuId: parseId<"Sku">(body.skuId),
      storeId,
      clock: { timezone: parseTimeZone(store.timezone), dayCutoff: parseLocalTime(store.dayCutoffMinutes) },
      at: body.serviceTime === undefined ? deps.now() : parseInstant(Date.parse(body.serviceTime)),
      customerGroupId: groupId === null ? null : parseId<"CustomerGroup">(groupId),
      channelId: parseId<"Channel">(order.channelId),
    };
  });

type PriceSnapshot = { readonly unitPrice: number; readonly standardPrice: number; readonly priceRowId: string };

// -----
// What a queued line's device showed. Offline that price stands, so the server
// keeps it rather than working it out again.
// -----
export type DevicePrices = {
  readonly price: Omit<PriceSnapshot, "priceRowId"> & { readonly priceRowId: string | null };
  readonly modifiers: ReadonlyMap<string, PriceSnapshot>;
  readonly flags: string[];
};

const resent = (line: LineRow, orderId: string): Effect.Effect<OrderLine, Refused> =>
  line.requestedOrderId === orderId
    ? Effect.succeed(toLine(line))
    : Effect.fail(new Refused({ status: 409, code: "ORDER_LINE_ID_TAKEN", message: "An order line has this ID" }));

export const addOrderLineSvc = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  staff: StaffContext,
  orderId: string,
  body: AddOrderLineBody,
  device?: DevicePrices,
): Effect.Effect<OrderLine, WriteError> =>
  Effect.gen(function* () {
    const { tenantId, storeId } = terminal;
    const order = yield* dbQuery(() => lockOrder(tx, tenantId, storeId, orderId));
    if (order === null) return yield* new NotFound();
    const sent = yield* dbQuery(() => findOrderLine(tx, tenantId, body.id));
    if (sent !== null) return yield* resent(sent, order.id);
    const customer = yield* customerOf(tx, terminal, order);
    const sale = yield* saleOf(deps, tx, terminal, order, customer, body);
    const data = yield* dbQuery(() => loadPriceData(tx, tenantId, storeId));
    const flags = device?.flags;
    const sku = yield* sellableSku(data, sale, flags);
    const picked = yield* pickedSkus(tx, staff, data, sku, body, flags);
    yield* checkCustomer([sku, ...picked.map((choice) => choice.sku)], customer?.kind ?? null, flags);
    const price =
      device === undefined
        ? yield* linePrice(staff, data, sale, sku, body)
        : yield* keptPrice(staff, sku, body, device.price, device.flags);
    const modifiers: NewLineModifier[] = [];
    for (const choice of picked) {
      const { choiceId, sku: chosen } = choice;
      const shown = device?.modifiers.get(choiceId);
      const { unitPrice, standardPrice, priceRowId } = shown ?? (yield* choicePrice(data, sale, chosen));
      const priced = { unitPrice, standardPrice, priceRowId };
      modifiers.push({ choiceId, skuId: chosen.id, taxClassId: chosen.taxClassId, ...priced });
    }
    const modifierPrices = modifiers.map((modifier) => modifier.unitPrice);
    const orderIdTaking = yield* orderTakingLines(deps, tx, terminal, staff, order);
    const line = {
      id: parseId<"OrderLine">(body.id),
      orderId: orderIdTaking,
      requestedOrderId: order.id,
      splitFromLineId: null,
      skuId: sale.skuId,
      quantity: body.quantity,
      taxClassId: sku.taxClassId,
      standardPrice: price.standardPrice,
      unitPrice: price.unitPrice,
      priceRowId: price.priceRowId,
      priceDataVersion: body.priceDataVersion,
      net: lineNet(price.unitPrice, modifierPrices, body.quantity),
      note: body.note ?? null,
      serviceTime: body.serviceTime === undefined ? null : new Date(body.serviceTime),
      postedBy: staff.staffId,
      postedAt: new Date(deps.now()),
      terminalId: terminal.id,
      bundleId: null,
      bundleSkuId: null,
      bundleAllOrNothing: null,
      bundlePricing: null,
    };
    yield* writeQuery(() => insertOrderLine(tx, tenantId, line, modifiers));
    yield* recordAddedLinesSvc(deps, tx, { terminal, staff, orderId: order.id, lineIds: [line.id] });
    yield* dbQuery(() => addOrderVersion(tx, tenantId, orderIdTaking));
    const saved = yield* dbQuery(() => findOrderLine(tx, tenantId, line.id));
    return saved === null ? yield* new NotFound() : toLine(saved);
  });
