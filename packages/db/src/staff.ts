import { and, eq } from "drizzle-orm";

import type { Id } from "@repo/core";

import type { Tx } from "./database.ts";
import { accessRoles, parties, partyPersons, partyStaff } from "./schema/index.ts";

export type NewStaff = {
  readonly partyId: string;
  readonly roleId: string;
  readonly storeIds: string[] | null;
  readonly pinVerifier: string;
};

export async function findParty(tx: Tx, tenantId: Id<"Tenant">, partyId: string) {
  const [party] = await tx
    .select({ kind: parties.kind, name: parties.displayName })
    .from(parties)
    .where(and(eq(parties.tenantId, tenantId), eq(parties.id, partyId)));
  return party ?? null;
}

export async function hasRole(tx: Tx, tenantId: Id<"Tenant">, roleId: string): Promise<boolean> {
  const roles = await tx
    .select({ id: accessRoles.id })
    .from(accessRoles)
    .where(and(eq(accessRoles.tenantId, tenantId), eq(accessRoles.id, roleId)));
  return roles.length > 0;
}

const staffOf = (tenantId: Id<"Tenant">, staffId: string) =>
  and(eq(partyStaff.tenantId, tenantId), eq(partyStaff.partyId, staffId));

export async function findStaff(tx: Tx, tenantId: Id<"Tenant">, staffId: string) {
  const [staff] = await tx
    .select({
      id: partyStaff.partyId,
      name: parties.displayName,
      roleId: partyStaff.roleId,
      storeIds: partyStaff.storeIds,
      status: partyStaff.status,
      loginId: partyPersons.loginId,
    })
    .from(partyStaff)
    .innerJoin(parties, and(eq(parties.tenantId, partyStaff.tenantId), eq(parties.id, partyStaff.partyId)))
    .innerJoin(
      partyPersons,
      and(eq(partyPersons.tenantId, partyStaff.tenantId), eq(partyPersons.partyId, partyStaff.partyId)),
    )
    .where(staffOf(tenantId, staffId))
    .for("update", { of: partyStaff });
  return staff ?? null;
}

export async function updateStaffPin(tx: Tx, tenantId: Id<"Tenant">, staffId: string, pinVerifier: string) {
  await tx.update(partyStaff).set({ pinVerifier }).where(staffOf(tenantId, staffId));
}

export async function setStaffEnded(tx: Tx, tenantId: Id<"Tenant">, staffId: string, endedAt: Date) {
  await tx
    .update(partyStaff)
    .set({ status: "ended", endedAt, pinVerifier: null, offlinePinVerifier: null })
    .where(staffOf(tenantId, staffId));
}

export async function insertPerson(tx: Tx, tenantId: Id<"Tenant">, partyId: Id<"Staff">, name: string) {
  await tx.insert(parties).values({ tenantId, id: partyId, kind: "person", displayName: name });
  await tx.insert(partyPersons).values({ tenantId, partyId });
}

export async function insertStaff(tx: Tx, tenantId: Id<"Tenant">, staff: NewStaff): Promise<boolean> {
  const added = await tx
    .insert(partyStaff)
    .values({ tenantId, ...staff })
    .onConflictDoNothing()
    .returning({ partyId: partyStaff.partyId });
  return added.length > 0;
}
