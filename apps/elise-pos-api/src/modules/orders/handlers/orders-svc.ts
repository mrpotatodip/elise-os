import { Effect } from "effect";
import { parseId } from "@repo/core";
import { findCounterChannel, findOrder, findOrderGroup, findTerminalCode, insertOrder, listOrderLines } from "@repo/db";

import type { OpenOrderBody, Order } from "@repo/contracts";
import type { StaffContext, TerminalRef, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, NotFound, Refused } from "#/lib/effect-runner";
import { type OrderRow, toOrder } from "#/lib/order-reads";
import { type WriteError, writeQuery } from "#/lib/write-query";

const findOwnOrder = (tx: Tx, terminal: TerminalRef, orderId: string): Effect.Effect<OrderRow | null, DbError> =>
  dbQuery(() => findOrder(tx, terminal.tenantId, terminal.storeId, orderId));

const readOrder = (tx: Tx, terminal: TerminalRef, order: OrderRow): Effect.Effect<Order, DbError> =>
  Effect.gen(function* () {
    const lines = yield* dbQuery(() => listOrderLines(tx, terminal.tenantId, order.id));
    return toOrder(order, lines);
  });

export const getOrderSvc = (tx: Tx, terminal: TerminalRef, orderId: string): Effect.Effect<Order, DbError | NotFound> =>
  Effect.gen(function* () {
    const order = yield* findOwnOrder(tx, terminal, orderId);
    return order === null ? yield* new NotFound() : yield* readOrder(tx, terminal, order);
  });

export const openOrderSvc = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  staff: StaffContext,
  // -----
  // `orderType` is a module's to set: no request carries it (ADR 0024).
  // -----
  body: OpenOrderBody & { readonly orderType?: string },
): Effect.Effect<Order, WriteError> =>
  Effect.gen(function* () {
    const code = yield* dbQuery(() => findTerminalCode(tx, terminal));
    if (!body.number.startsWith(`${code}-`)) {
      const message = "An order number starts with its terminal's code";
      return yield* new Refused({ status: 422, code: "ORDER_NUMBER_WRONG_TERMINAL", message });
    }
    const { orderGroupId } = body;
    if (orderGroupId !== null) {
      const group = yield* dbQuery(() => findOrderGroup(tx, terminal.tenantId, terminal.storeId, orderGroupId));
      if (group === null) return yield* new NotFound();
    }
    const channelId = body.channelId ?? (yield* dbQuery(() => findCounterChannel(tx, terminal.tenantId)));
    if (channelId === null) return yield* new NotFound();
    const order = {
      ...body,
      id: parseId<"Order">(body.id),
      channelId,
      storeId: terminal.storeId,
      terminalId: terminal.id,
      openedBy: staff.staffId,
      openedAt: new Date(deps.now()),
      linkedOrderId: null,
    };
    yield* writeQuery(() => insertOrder(tx, terminal.tenantId, order));
    const opened = yield* findOwnOrder(tx, terminal, body.id);
    const same = opened?.number === body.number && opened.orderType === (body.orderType ?? null);
    if (opened === null || opened.terminalId !== terminal.id || !same) {
      return yield* new Refused({ status: 409, code: "ORDER_ID_TAKEN", message: "An order has this ID" });
    }
    return yield* readOrder(tx, terminal, opened);
  });
