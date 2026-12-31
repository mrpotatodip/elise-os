import { Effect } from "effect";
import type { z } from "zod";
import { parseId } from "@repo/core";
import { addOrderVersion, claimCommand, findCommand, findOrderLine, lockOrder, orderHasAllocation } from "@repo/db";

import type { CommandAnswer, TerminalRef, Tx } from "@repo/db";

import { dbQuery, NotFound, Refused } from "#/lib/effect-runner";
import type { LineRow, OrderRow } from "#/lib/order-reads";
import type { WriteError } from "#/lib/write-query";

type Change = { readonly commandId: string; readonly version: number };

export const refuseChange = (code: string, message: string) => new Refused({ status: 409, code, message });

export const lockOwnOrder = (tx: Tx, terminal: TerminalRef, orderId: string) =>
  Effect.gen(function* () {
    const order = yield* dbQuery(() => lockOrder(tx, terminal.tenantId, terminal.storeId, orderId));
    return order === null ? yield* new NotFound() : order;
  });

export const requireOpen = (order: OrderRow): Effect.Effect<void, Refused> =>
  order.status === "open"
    ? Effect.void
    : Effect.fail(refuseChange("ORDER_CLOSED", "A paid or void order never changes"));

// -----
// One change to an order's state, applied once per command ID. The order stays
// locked until the request ends. A change made from an old version of the order
// is refused, so two terminals never overwrite each other.
// -----
export const changeOrder = <Answer extends CommandAnswer>(
  tx: Tx,
  terminal: TerminalRef,
  orderId: string,
  change: Change,
  answered: { readonly schema: z.ZodType<Answer>; readonly orderIdOf: (answer: Answer) => string },
  apply: (order: OrderRow) => Effect.Effect<Answer, WriteError>,
): Effect.Effect<Answer, WriteError> =>
  Effect.gen(function* () {
    const { tenantId } = terminal;
    const commandId = parseId<"Command">(change.commandId);
    const taken = refuseChange("COMMAND_ID_TAKEN", "Another command has this ID");
    const order = yield* lockOwnOrder(tx, terminal, orderId);
    const first = yield* dbQuery(() => findCommand(tx, tenantId, commandId));
    if (first !== null) {
      const sent = answered.schema.safeParse(first);
      return sent.success && answered.orderIdOf(sent.data) === order.id ? sent.data : yield* taken;
    }
    yield* requireOpen(order);
    if (order.version !== change.version) {
      return yield* refuseChange("ORDER_VERSION_STALE", "This order changed since the device read it");
    }
    if (yield* dbQuery(() => orderHasAllocation(tx, tenantId, order.id))) {
      return yield* refuseChange("ORDER_HAS_ALLOCATIONS", "Money has been taken for this order");
    }
    yield* dbQuery(() => addOrderVersion(tx, tenantId, order.id));
    const answer = yield* apply(order);
    const raced = yield* dbQuery(() => claimCommand(tx, tenantId, commandId, answer));
    return raced === null ? answer : yield* taken;
  });

export const activeLine = (
  tx: Tx,
  terminal: TerminalRef,
  orderId: string,
  lineId: string,
): Effect.Effect<LineRow, WriteError> =>
  Effect.gen(function* () {
    const line = yield* dbQuery(() => findOrderLine(tx, terminal.tenantId, lineId));
    if (line === null || line.orderId !== orderId) return yield* new NotFound();
    return line.status === "void" ? yield* refuseChange("LINE_VOID", "This line is void") : line;
  });
