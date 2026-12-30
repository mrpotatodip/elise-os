import { Effect } from "effect";
import {
  addOrderVersion,
  changeOrderLine,
  copyRoundLine,
  joinRoundLines,
  listCancelledRoundsOfLines,
  listOpenRoundLines,
  lockOrder,
  orderHasAllocation,
} from "@repo/db";

import type { StaffContext, TerminalRef, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery } from "#/lib/effect-runner";
import type { AddedLines, SplitLines } from "#/lib/line-events";

import { listLinkedChainSvc } from "./linked-chain";

type CancelledRound = {
  readonly terminal: TerminalRef;
  readonly staff: StaffContext;
  readonly roundOrderId: string;
};

// -----
// Voids the round's lines on every order no money was taken for. The orders are
// locked in ID order, as for a move, then read again.
// -----
export const voidRoundLinesSvc = (
  deps: AppDeps,
  tx: Tx,
  { terminal: { tenantId, storeId }, staff, roundOrderId }: CancelledRound,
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
// A fee sold on a passport's linked order is its round's too. One sold after the
// round was cancelled joins it and is voided, as the cancel would have done.
// -----
export const joinRoundLinesSvc = (
  deps: AppDeps,
  tx: Tx,
  { terminal, staff, orderId, lineIds }: AddedLines,
): Effect.Effect<void, DbError> =>
  Effect.gen(function* () {
    const { tenantId } = terminal;
    const orderIds = yield* listLinkedChainSvc(tx, terminal, orderId);
    yield* dbQuery(() => joinRoundLines(tx, tenantId, { orderIds, lineIds }));
    const cancelled = yield* dbQuery(() => listCancelledRoundsOfLines(tx, tenantId, lineIds));
    for (const round of cancelled) {
      yield* voidRoundLinesSvc(deps, tx, { terminal, staff, roundOrderId: round.orderId });
    }
  });

export const splitRoundLineSvc = (
  tx: Tx,
  { tenantId }: TerminalRef,
  { fromLineId, toLineId }: SplitLines,
): Effect.Effect<void, DbError> => dbQuery(() => copyRoundLine(tx, tenantId, fromLineId, toLineId));
