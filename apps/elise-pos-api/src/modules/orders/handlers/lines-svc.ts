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

import { checkCustomer, choicePrice, linePrice, pickedSkus, sellableSku } from "./line-checks";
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
    const sku = yield* sellableSku(data, sale);
    const picked = yield* pickedSkus(tx, staff, data, sku, body);
    yield* checkCustomer([sku, ...picked.map((choice) => choice.sku)], customer?.kind ?? null);
    const price = yield* linePrice(staff, data, sale, sku, body);
    const modifiers: NewLineModifier[] = [];
    for (const choice of picked) {
      const { unitPrice, standardPrice, priceRowId } = yield* choicePrice(data, sale, choice.sku);
      const { choiceId, sku: chosen } = choice;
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
      bundleId: null,
      bundleSkuId: null,
      bundleAllOrNothing: null,
      bundlePricing: null,
    };
    yield* writeQuery(() => insertOrderLine(tx, tenantId, line, modifiers));
    yield* dbQuery(() => addOrderVersion(tx, tenantId, orderIdTaking));
    return toLine({ ...line, status: "active", voidReason: null, modifiers });
  });
