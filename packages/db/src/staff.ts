import { and, arrayContains, asc, eq, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";

import { parseId } from "@repo/core";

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

export async function findRole(tx: Tx, tenantId: Id<"Tenant">, roleId: string) {
  const [role] = await tx
    .select({ permissions: accessRoles.permissions })
    .from(accessRoles)
    .where(and(eq(accessRoles.tenantId, tenantId), eq(accessRoles.id, roleId)));
  return role ?? null;
}

// -----
// The row stays locked to the end of the transaction, so the permissions that
// were checked are the ones the change replaces.
// -----
export async function lockRole(tx: Tx, tenantId: Id<"Tenant">, roleId: string) {
  const [role] = await tx
    .select({ id: accessRoles.id, name: accessRoles.name, permissions: accessRoles.permissions })
    .from(accessRoles)
    .where(and(eq(accessRoles.tenantId, tenantId), eq(accessRoles.id, roleId)))
    .for("update");
  return role ?? null;
}

type RoleChange = { readonly id: string; readonly name: string; readonly permissions: string[] };

export async function updateRole(tx: Tx, tenantId: Id<"Tenant">, { id, name, permissions }: RoleChange): Promise<void> {
  await tx
    .update(accessRoles)
    .set({ name, permissions })
    .where(and(eq(accessRoles.tenantId, tenantId), eq(accessRoles.id, id)));
}

export function listRoles(tx: Tx, tenantId: Id<"Tenant">) {
  return tx
    .select({ id: accessRoles.id, name: accessRoles.name, permissions: accessRoles.permissions })
    .from(accessRoles)
    .where(eq(accessRoles.tenantId, tenantId))
    .orderBy(asc(accessRoles.name), asc(accessRoles.id));
}

type NewRole = { readonly id: Id<"Role">; readonly name: string; readonly permissions: string[] };

export async function insertRole(tx: Tx, tenantId: Id<"Tenant">, role: NewRole): Promise<void> {
  await tx.insert(accessRoles).values({ tenantId, ...role });
}

export function listStaff(tx: Tx, tenantId: Id<"Tenant">) {
  return tx
    .select({
      id: partyStaff.partyId,
      name: parties.displayName,
      roleId: partyStaff.roleId,
      roleName: accessRoles.name,
      storeIds: partyStaff.storeIds,
      status: partyStaff.status,
      endedAt: partyStaff.endedAt,
      pinFailures: partyStaff.pinFailures,
    })
    .from(partyStaff)
    .innerJoin(parties, and(eq(parties.tenantId, partyStaff.tenantId), eq(parties.id, partyStaff.partyId)))
    .innerJoin(accessRoles, and(eq(accessRoles.tenantId, partyStaff.tenantId), eq(accessRoles.id, partyStaff.roleId)))
    .where(eq(partyStaff.tenantId, tenantId))
    .orderBy(asc(parties.displayName), asc(partyStaff.partyId));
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
      deadPinVerifier: partyStaff.deadPinVerifier,
      permissions: accessRoles.permissions,
    })
    .from(partyStaff)
    .innerJoin(parties, and(eq(parties.tenantId, partyStaff.tenantId), eq(parties.id, partyStaff.partyId)))
    .innerJoin(accessRoles, and(eq(accessRoles.tenantId, partyStaff.tenantId), eq(accessRoles.id, partyStaff.roleId)))
    .innerJoin(
      partyPersons,
      and(eq(partyPersons.tenantId, partyStaff.tenantId), eq(partyPersons.partyId, partyStaff.partyId)),
    )
    .where(staffOf(tenantId, staffId))
    .for("update", { of: partyStaff });
  return staff ?? null;
}

// -----
// The staff who may sign in at a store's terminals: active, with that store on
// their list or with no list. These are the verifiers such a terminal holds.
// -----
const staffOfStore = (tenantId: Id<"Tenant">, storeId: Id<"Store">) =>
  and(
    eq(partyStaff.tenantId, tenantId),
    eq(partyStaff.status, "active"),
    or(isNull(partyStaff.storeIds), arrayContains(partyStaff.storeIds, [storeId])),
  );

export function listStoreStaff(tx: Tx, tenantId: Id<"Tenant">, storeId: Id<"Store">) {
  return tx
    .select({ id: partyStaff.partyId, name: parties.displayName })
    .from(partyStaff)
    .innerJoin(parties, and(eq(parties.tenantId, partyStaff.tenantId), eq(parties.id, partyStaff.partyId)))
    .where(staffOfStore(tenantId, storeId))
    .orderBy(asc(parties.displayName), asc(partyStaff.partyId));
}

// -----
// An ended or reset staff PIN has no verifier, so a terminal drops it at its
// next download.
// -----
export function listStoreVerifiers(tx: Tx, tenantId: Id<"Tenant">, storeId: Id<"Store">) {
  return tx
    .select({
      id: partyStaff.partyId,
      name: parties.displayName,
      permissions: accessRoles.permissions,
      pinVerifier: sql<string>`${partyStaff.pinVerifier}`,
    })
    .from(partyStaff)
    .innerJoin(parties, and(eq(parties.tenantId, partyStaff.tenantId), eq(parties.id, partyStaff.partyId)))
    .innerJoin(accessRoles, and(eq(accessRoles.tenantId, partyStaff.tenantId), eq(accessRoles.id, partyStaff.roleId)))
    .where(and(staffOfStore(tenantId, storeId), isNotNull(partyStaff.pinVerifier)))
    .orderBy(asc(parties.displayName), asc(partyStaff.partyId));
}

export async function findStoreStaff(tx: Tx, tenantId: Id<"Tenant">, storeId: Id<"Store">, staffId: string) {
  const [staff] = await tx
    .select({
      id: partyStaff.partyId,
      name: parties.displayName,
      pinVerifier: partyStaff.pinVerifier,
      permissions: accessRoles.permissions,
    })
    .from(partyStaff)
    .innerJoin(parties, and(eq(parties.tenantId, partyStaff.tenantId), eq(parties.id, partyStaff.partyId)))
    .innerJoin(accessRoles, and(eq(accessRoles.tenantId, partyStaff.tenantId), eq(accessRoles.id, partyStaff.roleId)))
    .where(and(staffOfStore(tenantId, storeId), eq(partyStaff.partyId, staffId)));
  return staff === undefined ? null : { ...staff, id: parseId<"Staff">(staff.id) };
}

// -----
// The row stays locked until the request's transaction ends, so tries made
// together are each counted.
// -----
export async function lockPinFailures(tx: Tx, tenantId: Id<"Tenant">, staffId: string): Promise<number> {
  const [row] = await tx
    .select({ pinFailures: partyStaff.pinFailures })
    .from(partyStaff)
    .where(staffOf(tenantId, staffId))
    .for("update");
  return row?.pinFailures ?? 0;
}

export async function setPinFailures(tx: Tx, tenantId: Id<"Tenant">, staffId: string, pinFailures: number) {
  await tx.update(partyStaff).set({ pinFailures }).where(staffOf(tenantId, staffId));
}

export async function updateStaffPin(tx: Tx, tenantId: Id<"Tenant">, staffId: string, pinVerifier: string) {
  await tx.update(partyStaff).set({ pinVerifier, pinFailures: 0 }).where(staffOf(tenantId, staffId));
}

export async function updateStaffAccess(
  tx: Tx,
  tenantId: Id<"Tenant">,
  staffId: string,
  access: Pick<NewStaff, "roleId" | "storeIds">,
) {
  await tx.update(partyStaff).set(access).where(staffOf(tenantId, staffId));
}

export async function setStaffEnded(tx: Tx, tenantId: Id<"Tenant">, staffId: string, endedAt: Date) {
  await tx
    .update(partyStaff)
    .set({ status: "ended", endedAt, pinVerifier: null, offlinePinVerifier: null, deadPinVerifier: null })
    .where(staffOf(tenantId, staffId));
}

// -----
// Revokes the verifiers a lost terminal of this store held. The old staff PIN's
// verifier is kept apart, only so the same PIN cannot be set again.
// -----
export async function resetStoreStaffPins(tx: Tx, tenantId: Id<"Tenant">, storeId: Id<"Store">) {
  const reset = await tx
    .update(partyStaff)
    .set({
      pinVerifier: null,
      offlinePinVerifier: null,
      deadPinVerifier: sql`coalesce(${partyStaff.pinVerifier}, ${partyStaff.deadPinVerifier})`,
      pinFailures: 0,
    })
    .where(
      and(
        staffOfStore(tenantId, storeId),
        or(isNotNull(partyStaff.pinVerifier), isNotNull(partyStaff.offlinePinVerifier)),
      ),
    )
    .returning({ id: partyStaff.partyId });
  return reset.map((staff) => staff.id);
}

export function listStaffNames(tx: Tx, tenantId: Id<"Tenant">, staffIds: readonly string[]) {
  return tx
    .select({ id: parties.id, name: parties.displayName })
    .from(parties)
    .where(and(eq(parties.tenantId, tenantId), inArray(parties.id, [...staffIds])))
    .orderBy(asc(parties.displayName), asc(parties.id));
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
