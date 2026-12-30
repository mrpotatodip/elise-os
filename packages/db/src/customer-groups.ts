import { and, asc, eq } from "drizzle-orm";

import type { Id } from "@repo/core";

import type { Tx } from "./database.ts";
import { partyCustomerGroups, partyCustomers } from "./schema/index.ts";

type NewCustomerGroup = Omit<typeof partyCustomerGroups.$inferInsert, "tenantId">;

const columns = {
  id: partyCustomerGroups.id,
  key: partyCustomerGroups.key,
  name: partyCustomerGroups.name,
  isDefault: partyCustomerGroups.isDefault,
};

export function listCustomerGroups(tx: Tx, tenantId: Id<"Tenant">) {
  return tx
    .select(columns)
    .from(partyCustomerGroups)
    .where(eq(partyCustomerGroups.tenantId, tenantId))
    .orderBy(asc(partyCustomerGroups.key));
}

export async function defaultCustomerGroup(tx: Tx, tenantId: Id<"Tenant">): Promise<string | null> {
  const [group] = await tx
    .select({ id: partyCustomerGroups.id })
    .from(partyCustomerGroups)
    .where(and(eq(partyCustomerGroups.tenantId, tenantId), eq(partyCustomerGroups.isDefault, true)));
  return group?.id ?? null;
}

async function clearDefault(tx: Tx, tenantId: Id<"Tenant">) {
  await tx
    .update(partyCustomerGroups)
    .set({ isDefault: false })
    .where(and(eq(partyCustomerGroups.tenantId, tenantId), eq(partyCustomerGroups.isDefault, true)));
}

export async function insertCustomerGroup(tx: Tx, tenantId: Id<"Tenant">, group: NewCustomerGroup) {
  if (group.isDefault) await clearDefault(tx, tenantId);
  await tx.insert(partyCustomerGroups).values({ tenantId, ...group });
}

export async function setDefaultCustomerGroup(tx: Tx, tenantId: Id<"Tenant">, groupId: string) {
  await clearDefault(tx, tenantId);
  const [group] = await tx
    .update(partyCustomerGroups)
    .set({ isDefault: true })
    .where(and(eq(partyCustomerGroups.tenantId, tenantId), eq(partyCustomerGroups.id, groupId)))
    .returning(columns);
  return group ?? null;
}

export async function setCustomerGroup(
  tx: Tx,
  tenantId: Id<"Tenant">,
  partyId: string,
  customerGroupId: string | null,
) {
  await tx
    .insert(partyCustomers)
    .values({ tenantId, partyId, customerGroupId })
    .onConflictDoUpdate({ target: [partyCustomers.tenantId, partyCustomers.partyId], set: { customerGroupId } });
}
