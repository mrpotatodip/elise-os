import { Effect } from "effect";
import { parseId } from "@repo/core";
import {
  addOrderVersion,
  changeOrderLine,
  findOrderLine,
  insertOrderLine,
  loadPriceData,
  lockOrder,
  setOrderVoid,
} from "@repo/db";
import { MovedOrderLineSchema, OrderSchema } from "@repo/contracts";
import { splitLine } from "@repo/pos";

import type {
  MovedOrderLine,
  MoveOrderLineBody,
  Order,
  SplitOrderLineBody,
  VoidOrderBody,
  VoidOrderLineBody,
} from "@repo/contracts";
import type { StaffContext, TerminalRef, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { dbQuery, Refused } from "#/lib/effect-runner";
import type { LineRow, OrderRow } from "#/lib/order-reads";
import { type WriteError, writeQuery } from "#/lib/write-query";

import { checkCustomer } from "./line-checks";
import { recordSplitLineSvc } from "./line-hooks";
import { customerOf } from "./lines-svc";
import { activeLine, changeOrder, lockOwnOrder, refuseChange, requireOpen } from "./order-change";
import { getOrderSvc } from "./orders-svc";

const freeLineId = (tx: Tx, terminal: TerminalRef, lineId: string) =>
  Effect.gen(function* () {
    const taken = yield* dbQuery(() => findOrderLine(tx, terminal.tenantId, lineId));
    if (taken !== null) return yield* refuseChange("ORDER_LINE_ID_TAKEN", "An order line has this ID");
    return parseId<"OrderLine">(lineId);
  });

type ModifierRow = LineRow["modifiers"][number];

const copiedModifier = ({ choiceId, skuId, taxClassId, standardPrice, unitPrice, priceRowId }: ModifierRow) => ({
  choiceId,
  skuId,
  taxClassId,
  standardPrice,
  unitPrice,
  priceRowId,
});

export const splitOrderLineSvc = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  orderId: string,
  lineId: string,
  body: SplitOrderLineBody,
): Effect.Effect<Order, WriteError> =>
  changeOrder(tx, terminal, orderId, body, ORDER_ANSWER, (order) =>
    Effect.gen(function* () {
      const { tenantId } = terminal;
      const line = yield* activeLine(tx, terminal, order.id, lineId);
      const shares = splitLine(line, body);
      if (shares === null) {
        const message = "A split takes less than the whole line";
        return yield* new Refused({ status: 422, code: "SPLIT_TOO_LARGE", message });
      }
      const [kept, taken] = shares;
      const id = yield* freeLineId(tx, terminal, body.newLineId);
      yield* dbQuery(() => changeOrderLine(tx, tenantId, line.id, kept));
      const { modifiers, ...sold } = line;
      const copy = { ...sold, ...taken, id, splitFromLineId: line.id };
      yield* writeQuery(() => insertOrderLine(tx, tenantId, copy, modifiers.map(copiedModifier)));
      yield* recordSplitLineSvc(deps, tx, terminal, { fromLineId: line.id, toLineId: id });
      return yield* getOrderSvc(tx, terminal, order.id);
    }),
  );

const ORDER_ANSWER = { schema: OrderSchema, orderIdOf: (order: Order) => order.id };
const MOVED_ANSWER = { schema: MovedOrderLineSchema, orderIdOf: (moved: MovedOrderLine) => moved.from.id };

// -----
// The line's SKU, add-ons and bundle must still have the customer they need on
// the order it moves to.
// -----
const checkTarget = (tx: Tx, terminal: TerminalRef, target: OrderRow, line: LineRow) =>
  Effect.gen(function* () {
    const data = yield* dbQuery(() => loadPriceData(tx, terminal.tenantId, terminal.storeId));
    const customer = yield* customerOf(tx, terminal, target);
    const bundleSkuIds = line.bundleSkuId === null ? [] : [line.bundleSkuId];
    const skuIds = [line.skuId, ...bundleSkuIds, ...line.modifiers.map((modifier) => modifier.skuId)];
    const skus = skuIds.flatMap((skuId) => data.skus.get(parseId<"Sku">(skuId)) ?? []);
    yield* checkCustomer(skus, customer?.kind ?? null);
  });

export const moveOrderLineSvc = (
  tx: Tx,
  terminal: TerminalRef,
  orderId: string,
  lineId: string,
  body: MoveOrderLineBody,
): Effect.Effect<MovedOrderLine, WriteError> =>
  Effect.gen(function* () {
    const { tenantId, storeId } = terminal;
    // -----
    // Both orders are locked in ID order, so two opposite moves cannot
    // deadlock.
    // -----
    for (const id of [orderId, body.toOrderId].toSorted()) {
      yield* dbQuery(() => lockOrder(tx, tenantId, storeId, id));
    }
    return yield* changeOrder(tx, terminal, orderId, body, MOVED_ANSWER, (order) =>
      Effect.gen(function* () {
        if (body.toOrderId === order.id) {
          const message = "The line is already on that order";
          return yield* new Refused({ status: 422, code: "SAME_ORDER", message });
        }
        const line = yield* activeLine(tx, terminal, order.id, lineId);
        const target = yield* lockOwnOrder(tx, terminal, body.toOrderId);
        yield* requireOpen(target);
        yield* checkTarget(tx, terminal, target, line);
        yield* dbQuery(() => changeOrderLine(tx, tenantId, line.id, { orderId: target.id }));
        yield* dbQuery(() => addOrderVersion(tx, tenantId, target.id));
        const from = yield* getOrderSvc(tx, terminal, order.id);
        return { from, to: yield* getOrderSvc(tx, terminal, target.id) };
      }),
    );
  });

export const voidOrderSvc = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  staff: StaffContext,
  orderId: string,
  body: VoidOrderBody,
): Effect.Effect<Order, WriteError> =>
  changeOrder(tx, terminal, orderId, body, ORDER_ANSWER, (order) =>
    Effect.gen(function* () {
      const voided = { voidReason: body.reason, voidedBy: staff.staffId, voidedAt: new Date(deps.now()) };
      yield* dbQuery(() => setOrderVoid(tx, terminal.tenantId, order.id, voided));
      return yield* getOrderSvc(tx, terminal, order.id);
    }),
  );

export const voidOrderLineSvc = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  staff: StaffContext,
  orderId: string,
  lineId: string,
  body: VoidOrderLineBody,
): Effect.Effect<Order, WriteError> =>
  changeOrder(tx, terminal, orderId, body, ORDER_ANSWER, (order) =>
    Effect.gen(function* () {
      const line = yield* activeLine(tx, terminal, order.id, lineId);
      const voided = { voidReason: body.reason, voidedBy: staff.staffId, voidedAt: new Date(deps.now()) };
      yield* dbQuery(() => changeOrderLine(tx, terminal.tenantId, line.id, { status: "void", ...voided }));
      return yield* getOrderSvc(tx, terminal, order.id);
    }),
  );
