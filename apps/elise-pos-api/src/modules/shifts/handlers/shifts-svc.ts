import { Effect } from "effect";
import { parseId } from "@repo/core";
import { findOpenShift, findShift, insertShift, setShiftClosed, sumShiftCash } from "@repo/db";
import { expectedCash } from "@repo/pos";

import type { ClosedShift, CloseShiftBody, OpenShift, OpenShiftBody } from "@repo/contracts";
import type { Shift, ShiftClose, StaffContext, TerminalRef, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, NotFound, Refused } from "#/lib/effect-runner";
import { type WriteError, writeQuery } from "#/lib/write-query";

const toOpenShift = ({ id, openingFloat, openedBy, openedAt }: Shift): OpenShift => ({
  id,
  status: "open",
  openingFloat,
  openedBy,
  openedAt: openedAt.toISOString(),
});

const toClosedShift = (shift: Shift, close: ShiftClose): ClosedShift => ({
  ...toOpenShift(shift),
  status: "closed",
  closedBy: close.closedBy,
  closedAt: close.closedAt.toISOString(),
  countedCash: close.countedCash,
  expectedCash: close.expectedCash,
  variance: close.variance,
  reason: close.reason,
});

export const openShiftSvc = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  staff: StaffContext,
  { id, openingFloat }: OpenShiftBody,
): Effect.Effect<OpenShift, WriteError | Refused> =>
  Effect.gen(function* () {
    const shift = {
      id: parseId<"Shift">(id),
      storeId: terminal.storeId,
      terminalId: terminal.id,
      openedBy: staff.staffId,
      openingFloat,
      openedAt: new Date(deps.now()),
    };
    yield* writeQuery(() => insertShift(tx, terminal.tenantId, shift));
    const opened = yield* dbQuery(() => findShift(tx, terminal.tenantId, terminal.id, id));
    if (opened === null) {
      return yield* new Refused({ status: 409, code: "SHIFT_ID_TAKEN", message: "A shift has this ID" });
    }
    return toOpenShift(opened);
  });

export const currentShiftSvc = (tx: Tx, terminal: TerminalRef): Effect.Effect<OpenShift, DbError | NotFound> =>
  Effect.gen(function* () {
    const shift = yield* dbQuery(() => findOpenShift(tx, terminal.tenantId, terminal.id));
    return shift === null ? yield* new NotFound() : toOpenShift(shift);
  });

export const closeShiftSvc = (
  deps: AppDeps,
  tx: Tx,
  terminal: TerminalRef,
  staff: StaffContext,
  shiftId: string,
  { commandId, countedCash, reason }: CloseShiftBody,
): Effect.Effect<ClosedShift, DbError | NotFound | Refused> =>
  Effect.gen(function* () {
    const shift = yield* dbQuery(() => findShift(tx, terminal.tenantId, terminal.id, shiftId));
    if (shift === null) return yield* new NotFound();
    if (shift.close !== null) {
      if (shift.close.commandId === commandId) return toClosedShift(shift, shift.close);
      return yield* new Refused({ status: 409, code: "SHIFT_CLOSED", message: "This shift is already closed" });
    }
    const moved = yield* dbQuery(() => sumShiftCash(tx, terminal.tenantId, shiftId));
    const expected = expectedCash(shift.openingFloat, {
      cashSales: moved.sale,
      cashRefunds: 0,
      paidIn: moved.paidIn,
      payouts: -moved.payout,
    });
    const close = {
      commandId,
      closedBy: staff.staffId,
      closedAt: new Date(deps.now()),
      countedCash,
      expectedCash: expected,
      variance: countedCash - expected,
      reason,
    };
    yield* dbQuery(() => setShiftClosed(tx, terminal.tenantId, shiftId, close));
    return toClosedShift(shift, close);
  });
