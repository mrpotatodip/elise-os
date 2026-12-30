import { Effect } from "effect";
import { findStore, listStores } from "@repo/db";

import type { Store, StoreListItem } from "@repo/contracts";
import type { StaffContext, Tx } from "@repo/db";

import { type DbError, dbQuery, NotFound } from "#/lib/effect-runner";

export const listStoresSvc = (tx: Tx, staff: StaffContext): Effect.Effect<StoreListItem[], DbError> =>
  dbQuery(() => listStores(tx, staff.tenantId, staff.storeIds));

export const getStoreSvc = (tx: Tx, staff: StaffContext, storeId: string): Effect.Effect<Store, DbError | NotFound> =>
  Effect.gen(function* () {
    const store = yield* dbQuery(() => findStore(tx, staff.tenantId, staff.storeIds, storeId));
    return store ?? (yield* new NotFound());
  });
