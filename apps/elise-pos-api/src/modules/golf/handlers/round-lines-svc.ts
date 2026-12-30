import { Effect } from "effect";
import {
  addOrderVersion,
  changeOrderLine,
  copyRoundLine,
  joinRoundLines,
  listOpenRoundLines,
  lockOrder,
  orderHasAllocation,
} from "@repo/db";

import type { StaffContext, TerminalRef, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery } from "#/lib/effect-runner";

import { linkedChain } from "./linked-chain";

// -----
// Voids the round's lines on every order no money was taken for. The orders are
// locked in ID order, as for a move, then read again.
// -----
export const voidRoundLinesSvc = (
  deps: AppDeps,
  tx: Tx,
  { tenantId, storeId }: TerminalRef,
  staff: StaffContext,
  roundOrderId: string,
): Effect.Effect<void, DbError> =>
  Effect.gen(function* () {
    const open = () => dbQuery(() => listOpenRoundLines(tx, tenantId, roundOrderId));
    const orderIds = [...new Set((yield* open()).map((line) => line.orderId))].toSorted();
    for (const id of orderIds) yield* dbQuery(() => lockOrder(tx, tenantId, storeId, id));
    const lines = yield* open();
    const voided = {
      status: "void" as const,
      voidReason: "Round cancelled",
      voidedBy: staff.staffId,
      voidedAt: new Date(deps.now()),
    };
    for (const id of orderIds) {
      const taking = lines.filter((line) => line.orderId === id);
      if (taking.length === 0 || (yield* dbQuery(() => orderHasAllocation(tx, tenantId, id)))) continue;
      for (const { lineId } of taking) yield* dbQuery(() => changeOrderLine(tx, tenantId, lineId, voided));
      yield* dbQuery(() => addOrderVersion(tx, tenantId, id));
    }
  });

// -----
// A fee sold on a passport's linked order is its round's too.
// -----
export const joinRoundLinesSvc = (
  tx: Tx,
  terminal: TerminalRef,
  orderId: string,
  lineIds: readonly string[],
): Effect.Effect<void, DbError> =>
  Effect.gen(function* () {
    const chain = yield* linkedChain(tx, terminal, orderId);
    yield* dbQuery(() => joinRoundLines(tx, terminal.tenantId, chain, lineIds));
  });

export const splitRoundLineSvc = (
  tx: Tx,
  { tenantId }: TerminalRef,
  fromLineId: string,
  toLineId: string,
): Effect.Effect<void, DbError> => dbQuery(() => copyRoundLine(tx, tenantId, fromLineId, toLineId));
