import { Effect } from "effect";
import { findShiftReport, listShiftsOpenedBetween, sumShiftCash } from "@repo/db";

import type { ShiftReport } from "@repo/contracts";
import type { ShiftReportRow, StaffContext, Tx } from "@repo/db";

import { type DbError, dbQuery, NotFound } from "#/lib/effect-runner";
import { dateAt, storeClockOf, windowAround } from "#/lib/store-clock";

// -----
// An open shift answers no cash that moved: with the float, it would give away
// the expected cash and end the blind count.
// -----
const toReport = (tx: Tx, staff: StaffContext, row: ShiftReportRow, businessDate: string) =>
  Effect.gen(function* () {
    const { id, terminalCode, openedByName, timezone, openingFloat } = row;
    const openedAt = row.openedAt.toISOString();
    const base = { id, businessDate, terminalCode, openedByName, openedAt, timezone, openingFloat };
    const { closedByName, closedAt, countedCash, expectedCash, variance, reason } = row;
    if (
      closedByName === null ||
      closedAt === null ||
      countedCash === null ||
      expectedCash === null ||
      variance === null ||
      reason === null
    ) {
      return { ...base, status: "open" as const };
    }
    const moved = yield* dbQuery(() => sumShiftCash(tx, staff.tenantId, id));
    return {
      ...base,
      status: "closed" as const,
      closedByName,
      closedAt: closedAt.toISOString(),
      cashSales: moved.sale,
      paidIn: moved.paidIn,
      payouts: -moved.payout,
      countedCash,
      expectedCash,
      variance,
      reason,
    };
  });

export const listShiftsSvc = (
  tx: Tx,
  staff: StaffContext,
  storeId: string,
  date: string,
): Effect.Effect<ShiftReport[], DbError | NotFound> =>
  Effect.gen(function* () {
    const clock = yield* storeClockOf(tx, staff, storeId);
    const { from, to } = windowAround(date);
    const rows = yield* dbQuery(() => listShiftsOpenedBetween(tx, staff.tenantId, storeId, from, to));
    const ofDate = rows.filter((row) => dateAt(row.openedAt, clock) === date);
    return yield* Effect.forEach(ofDate, (row) => toReport(tx, staff, row, date));
  });

export const readShiftSvc = (
  tx: Tx,
  staff: StaffContext,
  shiftId: string,
): Effect.Effect<ShiftReport, DbError | NotFound> =>
  Effect.gen(function* () {
    const row = yield* dbQuery(() => findShiftReport(tx, staff.tenantId, shiftId));
    if (row === null) return yield* new NotFound();
    const clock = yield* storeClockOf(tx, staff, row.storeId);
    return yield* toReport(tx, staff, row, dateAt(row.openedAt, clock));
  });
