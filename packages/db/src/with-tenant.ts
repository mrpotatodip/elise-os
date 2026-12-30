import { and, eq, sql } from "drizzle-orm";

import { isStaffActive, parseId, parseInstant } from "@repo/core";

import type { Id, Instant } from "@repo/core";

import type { Db, Tx, TxOf } from "./database.ts";
import { accessRoles, partyPersons, partyStaff } from "./schema/index.ts";

export type TenantScope = {
  readonly tenantId: Id<"Tenant">;
  readonly storeIds: readonly Id<"Store">[] | null;
  readonly staffId: Id<"Staff"> | null;
  readonly terminalId: Id<"Terminal"> | null;
};

export type StaffRequest = {
  readonly tenantId: Id<"Tenant">;
  readonly loginId: Id<"Login">;
  readonly at: Instant;
};

export type StaffContext = {
  readonly tenantId: Id<"Tenant">;
  readonly staffId: Id<"Staff">;
  readonly storeIds: readonly Id<"Store">[] | null;
  readonly permissions: readonly string[];
};

const setLocal = (tx: Tx, name: string, value: string) => tx.execute(sql`select set_config(${name}, ${value}, true)`);

const setStores = (tx: Tx, storeIds: readonly Id<"Store">[]) =>
  setLocal(tx, "app.store_ids", `{${storeIds.join(",")}}`);

// -----
// Records who signs what for the rest of a tenant transaction, once a session
// has proved it (the audit log reads it).
// -----
export const setStaffSetting = (tx: Tx, staffId: Id<"Staff">) => setLocal(tx, "app.staff_id", staffId);

async function findActiveStaff(tx: Tx, { tenantId, loginId, at }: StaffRequest): Promise<StaffContext | null> {
  const [staff] = await tx
    .select({
      partyId: partyStaff.partyId,
      storeIds: partyStaff.storeIds,
      endedAt: partyStaff.endedAt,
      permissions: accessRoles.permissions,
    })
    .from(partyStaff)
    .innerJoin(
      partyPersons,
      and(eq(partyPersons.tenantId, partyStaff.tenantId), eq(partyPersons.partyId, partyStaff.partyId)),
    )
    .innerJoin(accessRoles, and(eq(accessRoles.tenantId, partyStaff.tenantId), eq(accessRoles.id, partyStaff.roleId)))
    .where(and(eq(partyStaff.tenantId, tenantId), eq(partyPersons.loginId, loginId)));
  if (staff === undefined) return null;
  const endedAt = staff.endedAt === null ? null : parseInstant(staff.endedAt.getTime());
  if (!isStaffActive(endedAt, at)) return null;
  return {
    tenantId,
    staffId: parseId<"Staff">(staff.partyId),
    storeIds: staff.storeIds === null ? null : staff.storeIds.map((storeId) => parseId<"Store">(storeId)),
    permissions: staff.permissions,
  };
}

// -----
// The one way into a tenant's data (tenancy 2.1). Every setting lasts only
// until this transaction ends, so a pooled connection never carries one
// tenant's setting into the next request.
// -----
export function withTenant<Database extends Db, Result>(
  db: Database,
  scope: TenantScope,
  run: (tx: TxOf<Database>) => Promise<Result>,
): Promise<Result> {
  return db.transaction(async (tx: TxOf<Database>) => {
    await setLocal(tx, "app.tenant_id", scope.tenantId);
    if (scope.storeIds !== null) await setStores(tx, scope.storeIds);
    if (scope.staffId !== null) await setLocal(tx, "app.staff_id", scope.staffId);
    if (scope.terminalId !== null) await setLocal(tx, "app.terminal_id", scope.terminalId);
    return run(tx);
  });
}

// -----
// The tenant transaction of a signed-in staff member. The staff and store
// settings come from the staff role read inside it, and `run` is never called
// for a login with no active staff role in the tenant.
// -----
export function withStaffTenant<Database extends Db>(
  db: Database,
  request: StaffRequest,
  run: (tx: TxOf<Database>, staff: StaffContext) => Promise<void>,
): Promise<{ readonly refused: boolean }> {
  const scope = { tenantId: request.tenantId, storeIds: null, staffId: null, terminalId: null };
  return withTenant(db, scope, async (tx) => {
    const staff = await findActiveStaff(tx, request);
    if (staff === null) return { refused: true };
    await setStaffSetting(tx, staff.staffId);
    if (staff.storeIds !== null) await setStores(tx, staff.storeIds);
    await run(tx, staff);
    return { refused: false };
  });
}
