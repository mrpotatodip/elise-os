import { and, asc, eq, inArray } from "drizzle-orm";

import type { Id } from "@repo/core";

import type { Tx } from "./database.ts";
import { tenantStoreHolidays, tenantStores } from "./schema/index.ts";

const inScope = (tenantId: Id<"Tenant">, storeIds: readonly Id<"Store">[] | null) =>
  and(
    eq(tenantStores.tenantId, tenantId),
    eq(tenantStores.archived, false),
    storeIds === null ? undefined : inArray(tenantStores.id, [...storeIds]),
  );

export function listStores(tx: Tx, tenantId: Id<"Tenant">, storeIds: readonly Id<"Store">[] | null) {
  return tx
    .select({ id: tenantStores.id, name: tenantStores.name, timezone: tenantStores.timezone })
    .from(tenantStores)
    .where(inScope(tenantId, storeIds))
    .orderBy(asc(tenantStores.name), asc(tenantStores.id));
}

export async function setStoreHoliday(
  tx: Tx,
  tenantId: Id<"Tenant">,
  storeId: string,
  date: string,
  name: string,
): Promise<void> {
  await tx
    .insert(tenantStoreHolidays)
    .values({ tenantId, storeId, date, name })
    .onConflictDoUpdate({
      target: [tenantStoreHolidays.tenantId, tenantStoreHolidays.storeId, tenantStoreHolidays.date],
      set: { name, archived: false },
    });
}

export async function archiveStoreHoliday(tx: Tx, tenantId: Id<"Tenant">, storeId: string, date: string) {
  const [holiday] = await tx
    .update(tenantStoreHolidays)
    .set({ archived: true })
    .where(
      and(
        eq(tenantStoreHolidays.tenantId, tenantId),
        eq(tenantStoreHolidays.storeId, storeId),
        eq(tenantStoreHolidays.date, date),
        eq(tenantStoreHolidays.archived, false),
      ),
    )
    .returning({ date: tenantStoreHolidays.date, name: tenantStoreHolidays.name });
  return holiday ?? null;
}

export async function findStore(
  tx: Tx,
  tenantId: Id<"Tenant">,
  storeIds: readonly Id<"Store">[] | null,
  storeId: string,
) {
  const [store] = await tx
    .select({
      id: tenantStores.id,
      name: tenantStores.name,
      timezone: tenantStores.timezone,
      dayCutoffMinutes: tenantStores.dayCutoffMinutes,
    })
    .from(tenantStores)
    .where(and(inScope(tenantId, storeIds), eq(tenantStores.id, storeId)));
  if (store === undefined) return null;
  const holidays = await tx
    .select({ date: tenantStoreHolidays.date, name: tenantStoreHolidays.name })
    .from(tenantStoreHolidays)
    .where(
      and(
        eq(tenantStoreHolidays.tenantId, tenantId),
        eq(tenantStoreHolidays.storeId, storeId),
        eq(tenantStoreHolidays.archived, false),
      ),
    )
    .orderBy(asc(tenantStoreHolidays.date));
  return { ...store, holidays };
}
