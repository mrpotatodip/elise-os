import { Effect } from "effect";
import { findOrder } from "@repo/db";

import type { TerminalRef, Tx } from "@repo/db";

import { dbQuery } from "#/lib/effect-runner";

// -----
// The order, then each order it is linked to, back to the first.
// -----
export const linkedChain = (tx: Tx, { tenantId, storeId }: TerminalRef, orderId: string) =>
  Effect.gen(function* () {
    const chain = [orderId];
    for (const id of chain) {
      const order = yield* dbQuery(() => findOrder(tx, tenantId, storeId, id));
      if (order !== null && order.linkedOrderId !== null) chain.push(order.linkedOrderId);
    }
    return chain;
  });
