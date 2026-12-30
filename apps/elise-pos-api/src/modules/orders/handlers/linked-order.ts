import { Effect } from "effect";
import { parseId } from "@repo/core";
import { findLinkedOrders, insertOrder } from "@repo/db";

import type { StaffContext, TerminalRef, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { dbQuery } from "#/lib/effect-runner";
import type { OrderRow } from "#/lib/order-reads";
import { type WriteError, writeQuery } from "#/lib/write-query";

// -----
// The order that takes a line for `order`: itself while it is open, else its
// open linked order, else a new one. The closed order is locked by the caller,
// so two lines sent at once share one linked order. Its number is the closed
// order's with `-L` and a count, which no terminal's counter can produce.
// -----
export const orderTakingLines = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  staff: StaffContext,
  order: OrderRow,
): Effect.Effect<string, WriteError> =>
  Effect.gen(function* () {
    if (order.status === "open") return order.id;
    const { tenantId } = terminal;
    const linked = yield* dbQuery(() => findLinkedOrders(tx, tenantId, order.id));
    const open = linked.find((other) => other.status === "open");
    if (open !== undefined) return open.id;
    const id = deps.newId<"Order">();
    const next = {
      id,
      storeId: parseId<"Store">(order.storeId),
      terminalId: parseId<"Terminal">(order.terminalId),
      number: `${order.number}-L${linked.length + 1}`,
      customerId: order.customerId,
      orderGroupId: order.orderGroupId,
      channelId: order.channelId,
      linkedOrderId: order.id,
      openedBy: staff.staffId,
      openedAt: new Date(deps.now()),
    };
    yield* writeQuery(() => insertOrder(tx, tenantId, next));
    return id;
  });
