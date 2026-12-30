import { Effect } from "effect";
import { businessDateOf, parseId, parseLocalTime, parseTimeZone } from "@repo/core";
import { findStore, listStores, loadPriceData } from "@repo/db";
import type { PriceData } from "@repo/pos";

import type { StaffContext, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, NotFound } from "#/lib/effect-runner";

// -----
// Holidays are the only part of the price data that a store changes, and the
// standard list takes every day, so any store of the tenant answers the same.
// The business date is read on the first one's clock.
// -----
export const priceDataNow = (
  tx: Tx,
  staff: StaffContext,
  now: AppDeps["now"],
): Effect.Effect<{ readonly data: PriceData; readonly date: ReturnType<typeof businessDateOf> }, DbError | NotFound> =>
  Effect.gen(function* () {
    const [first] = yield* dbQuery(() => listStores(tx, staff.tenantId, null));
    if (first === undefined) return yield* new NotFound();
    const storeId = parseId<"Store">(first.id);
    const store = yield* dbQuery(() => findStore(tx, staff.tenantId, null, storeId));
    if (store === null) return yield* new NotFound();
    const clock = { timezone: parseTimeZone(store.timezone), dayCutoff: parseLocalTime(store.dayCutoffMinutes) };
    const data = yield* dbQuery(() => loadPriceData(tx, staff.tenantId, storeId));
    return { data, date: businessDateOf(now(), clock) };
  });
