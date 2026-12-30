import { and, asc, eq } from "drizzle-orm";

import { isStaffActive, parseId, parseInstant } from "@repo/core";

import type { Id, Instant } from "@repo/core";

import type { Db } from "./database.ts";
import { partyPersons, partyStaff, platformSessions, tenants } from "./schema/index.ts";
import { withAuth } from "./with-auth.ts";

export type StaffTenant = { readonly id: Id<"Tenant">; readonly name: string };

export function listStaffTenants<Database extends Db>(db: Database, loginId: Id<"Login">, at: Instant) {
  return withAuth(db, loginId, async (tx): Promise<StaffTenant[]> => {
    const rows = await tx
      .select({ id: tenants.id, name: tenants.name, endedAt: partyStaff.endedAt })
      .from(partyPersons)
      .innerJoin(
        partyStaff,
        and(eq(partyStaff.tenantId, partyPersons.tenantId), eq(partyStaff.partyId, partyPersons.partyId)),
      )
      .innerJoin(tenants, eq(tenants.id, partyPersons.tenantId))
      .where(eq(partyPersons.loginId, loginId))
      .orderBy(asc(tenants.name), asc(tenants.id));
    return rows
      .filter((row) => isStaffActive(row.endedAt === null ? null : parseInstant(row.endedAt.getTime()), at))
      .map((row) => ({ id: parseId<"Tenant">(row.id), name: row.name }));
  });
}

export function setSessionTenant<Database extends Db>(
  db: Database,
  loginId: Id<"Login">,
  sessionId: string,
  tenantId: Id<"Tenant">,
) {
  return withAuth(db, loginId, async (tx) => {
    await tx
      .update(platformSessions)
      .set({ activeTenantId: tenantId })
      .where(and(eq(platformSessions.id, sessionId), eq(platformSessions.userId, loginId)));
  });
}
