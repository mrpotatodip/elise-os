import { Effect } from "effect";
import { findOrder, findPayment, listOrderLines, sumOrderCharges } from "@repo/db";
import { orderTotal } from "@repo/pos";

import type { Payment } from "@repo/contracts";
import type { TerminalRef, Tx } from "@repo/db";

import { type DbError, dbQuery, NotFound } from "#/lib/effect-runner";

export type PaymentRow = NonNullable<Awaited<ReturnType<typeof findPayment>>>;

const orderState = (
  tx: Tx,
  { tenantId, storeId }: TerminalRef,
  orderId: string,
): Effect.Effect<Payment["orders"][number], DbError | NotFound> =>
  Effect.gen(function* () {
    const order = yield* dbQuery(() => findOrder(tx, tenantId, storeId, orderId));
    if (order === null) return yield* new NotFound();
    const lines = yield* dbQuery(() => listOrderLines(tx, tenantId, orderId));
    const paid = yield* dbQuery(() => sumOrderCharges(tx, tenantId, orderId));
    return { id: order.id, status: order.status, version: order.version, total: orderTotal(lines), paid };
  });

// -----
// The payment as it was recorded, and its orders as they are now.
// -----
export const readPayment = (
  tx: Tx,
  terminal: TerminalRef,
  row: PaymentRow,
): Effect.Effect<Payment, DbError | NotFound> =>
  Effect.gen(function* () {
    const orderIds = [...new Set(row.allocations.map((allocation) => allocation.orderId))];
    const orders: Payment["orders"] = [];
    for (const orderId of orderIds) orders.push(yield* orderState(tx, terminal, orderId));
    return {
      id: row.id,
      kind: row.kind,
      tenderTypeId: row.tenderTypeId,
      amount: row.amount,
      tendered: row.tendered,
      change: row.change,
      reference: row.reference,
      reason: row.reason,
      payeeCategory: row.payeeCategory,
      shiftId: row.shiftId,
      enteredBy: row.enteredBy,
      occurredAt: row.occurredAt.toISOString(),
      allocations: row.allocations,
      orders,
    };
  });
