import { Effect } from "effect";
import { listOrderLines, lockOrder, sumOrderCharges } from "@repo/db";
import { orderTotal } from "@repo/pos";

import type { TerminalRef, Tx } from "@repo/db";

import { dbQuery } from "#/lib/effect-runner";

// -----
// Orders are locked in ID order, so two payments for the same orders cannot
// wait on each other.
// -----
export const orderIdsInLockOrder = (allocations: readonly { readonly orderId: string }[]) =>
  [...new Set(allocations.map((allocation) => allocation.orderId))].toSorted();

// -----
// The order stays locked until the request's transaction ends.
// -----
export const lockOrderCharges = (tx: Tx, { tenantId, storeId }: TerminalRef, orderId: string) =>
  Effect.gen(function* () {
    const order = yield* dbQuery(() => lockOrder(tx, tenantId, storeId, orderId));
    if (order === null) return null;
    const total = orderTotal(yield* dbQuery(() => listOrderLines(tx, tenantId, orderId)));
    const paid = yield* dbQuery(() => sumOrderCharges(tx, tenantId, orderId));
    return { order, total, paid };
  });
