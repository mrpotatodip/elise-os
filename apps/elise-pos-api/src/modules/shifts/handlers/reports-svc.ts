import { Effect } from "effect";
import { businessDateOf, parseInstant, parseLocalTime, parseTimeZone } from "@repo/core";
import { findShiftReport, findStore, listShiftsOpenedBetween, sumShiftCash } from "@repo/db";

import type { ShiftReport } from "@repo/contracts";
import type { ShiftReportRow, StaffContext, Tx } from "@repo/db";

import { type DbError, dbQuery, NotFound } from "#/lib/effect-runner";

const DAY = 86_400_000;

const storeOf = (tx: Tx, { tenantId, storeIds }: StaffContext, storeId: string) =>
  Effect.gen(function* () {
    const store = yield* dbQuery(() => findStore(tx, tenantId, storeIds, storeId));
    return store === null ? yield* new NotFound() : store;
  });

const clockOf = ({ timezone, dayCutoffMinutes }: { timezone: string; dayCutoffMinutes: number }) => ({
  timezone: parseTimeZone(timezone),
  dayCutoff: parseLocalTime(dayCutoffMinutes),
});

// -----
// An open shift answers no cash that moved: with the float, it would give away
// the expected cash and end the blind count.
// -----
const toReport = (tx: Tx, staff: StaffContext, row: ShiftReportRow, businessDate: string) =>
  Effect.gen(function* () {
    const { id, terminalCode, openedByName, openedAt, openingFloat } = row;
    const base = { id, businessDate, terminalCode, openedByName, openedAt: openedAt.toISOString(), openingFloat };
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

const businessDate = (row: ShiftReportRow, clock: ReturnType<typeof clockOf>) =>
  businessDateOf(parseInstant(row.openedAt.getTime()), clock);

export const listShiftsSvc = (
  tx: Tx,
  staff: StaffContext,
  storeId: string,
  date: string,
): Effect.Effect<ShiftReport[], DbError | NotFound> =>
  Effect.gen(function* () {
    const clock = clockOf(yield* storeOf(tx, staff, storeId));
    const midnight = Date.parse(date);
    const rows = yield* dbQuery(() =>
      listShiftsOpenedBetween(tx, staff.tenantId, storeId, new Date(midnight - DAY), new Date(midnight + 3 * DAY)),
    );
    const ofDate = rows.filter((row) => businessDate(row, clock) === date);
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
    const clock = clockOf(yield* storeOf(tx, staff, row.storeId));
    return yield* toReport(tx, staff, row, businessDate(row, clock));
  });
