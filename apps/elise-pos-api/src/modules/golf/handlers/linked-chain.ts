import { Effect } from "effect";
import { findOrder } from "@repo/db";

import type { TerminalRef, Tx } from "@repo/db";

import { type DbError, dbQuery } from "#/lib/effect-runner";

export const listLinkedChainSvc = (
  tx: Tx,
  { tenantId, storeId }: TerminalRef,
  orderId: string,
): Effect.Effect<string[], DbError> =>
  Effect.gen(function* () {
    const chain = [orderId];
    for (const id of chain) {
      const order = yield* dbQuery(() => findOrder(tx, tenantId, storeId, id));
      if (order !== null && order.linkedOrderId !== null) chain.push(order.linkedOrderId);
    }
    return chain;
  });
