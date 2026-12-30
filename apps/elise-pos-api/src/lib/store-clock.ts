import { Effect } from "effect";
import { type BusinessDate, businessDateOf, parseInstant, parseLocalTime, parseTimeZone } from "@repo/core";
import { findStore } from "@repo/db";

import type { StaffContext, Tx } from "@repo/db";

import { type DbError, dbQuery, NotFound } from "#/lib/effect-runner";

const DAY = 86_400_000;

// -----
// Another tenant's store, or one outside the staff member's stores, is not
// found.
// -----
export const storeClockOf = (
  tx: Tx,
  { tenantId, storeIds }: StaffContext,
  storeId: string,
): Effect.Effect<ReturnType<typeof clockOf>, DbError | NotFound> =>
  Effect.gen(function* () {
    const store = yield* dbQuery(() => findStore(tx, tenantId, storeIds, storeId));
    return store === null ? yield* new NotFound() : clockOf(store);
  });

const clockOf = ({ timezone, dayCutoffMinutes }: { timezone: string; dayCutoffMinutes: number }) => ({
  timezone: parseTimeZone(timezone),
  dayCutoff: parseLocalTime(dayCutoffMinutes),
});

export type Clock = ReturnType<typeof clockOf>;

export const dateAt = (at: Date, clock: Clock): BusinessDate => businessDateOf(parseInstant(at.getTime()), clock);

// -----
// Wide enough to hold every moment of `date` in any timezone and cut-off; the
// caller keeps those whose `dateAt` is `date`.
// -----
export const windowAround = (date: string) => {
  const midnight = Date.parse(date);
  return { from: new Date(midnight - DAY), to: new Date(midnight + 3 * DAY) };
};
