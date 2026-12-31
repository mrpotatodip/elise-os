import { Effect } from "effect";
import { archiveStoreHoliday, findStore, listStores, setStoreHoliday } from "@repo/db";

import type { Holiday, Store, StoreListItem } from "@repo/contracts";
import type { StaffContext, Tx } from "@repo/db";

import { type DbError, dbQuery, NotFound } from "#/lib/effect-runner";

export const listStoresSvc = (tx: Tx, staff: StaffContext): Effect.Effect<StoreListItem[], DbError> =>
  dbQuery(() => listStores(tx, staff.tenantId, staff.storeIds));

export const getStoreSvc = (tx: Tx, staff: StaffContext, storeId: string): Effect.Effect<Store, DbError | NotFound> =>
  Effect.gen(function* () {
    const store = yield* dbQuery(() => findStore(tx, staff.tenantId, staff.storeIds, storeId));
    return store ?? (yield* new NotFound());
  });

export const removeHolidaySvc = (
  tx: Tx,
  staff: StaffContext,
  storeId: string,
  date: string,
): Effect.Effect<Holiday, DbError | NotFound> =>
  Effect.gen(function* () {
    yield* getStoreSvc(tx, staff, storeId);
    const holiday = yield* dbQuery(() => archiveStoreHoliday(tx, staff.tenantId, storeId, date));
    return holiday ?? (yield* new NotFound());
  });

export const setHolidaySvc = (
  tx: Tx,
  staff: StaffContext,
  storeId: string,
  holiday: Holiday,
): Effect.Effect<Holiday, DbError | NotFound> =>
  Effect.gen(function* () {
    yield* getStoreSvc(tx, staff, storeId);
    yield* dbQuery(() => setStoreHoliday(tx, staff.tenantId, storeId, holiday.date, holiday.name));
    return holiday;
  });
