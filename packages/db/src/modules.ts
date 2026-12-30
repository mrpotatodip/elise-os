import { and, asc, eq } from "drizzle-orm";

import type { Id } from "@repo/core";

import type { Db, Tx } from "./database.ts";
import { tenantModules, tenants } from "./schema/index.ts";
import { type StaffRequest, withStaffTenant } from "./with-tenant.ts";

export type ModuleName = (typeof tenantModules.$inferSelect)["module"];

export async function listOnModules(tx: Tx, tenantId: Id<"Tenant">): Promise<ModuleName[]> {
  const rows = await tx
    .select({ module: tenantModules.module })
    .from(tenantModules)
    .where(and(eq(tenantModules.tenantId, tenantId), eq(tenantModules.enabled, true)))
    .orderBy(asc(tenantModules.module));
  return rows.map((row) => row.module);
}

export type StaffAccess = { permissions: string[]; modules: ModuleName[]; allStores: boolean; currency?: string };

export async function staffAccess<Database extends Db>(db: Database, request: StaffRequest) {
  let access: StaffAccess = { permissions: [], modules: [], allStores: false };
  await withStaffTenant(db, request, async (tx, staff) => {
    const modules = await listOnModules(tx, staff.tenantId);
    const [tenant] = await tx
      .select({ currency: tenants.currency })
      .from(tenants)
      .where(eq(tenants.id, staff.tenantId));
    access = { permissions: [...staff.permissions], modules, allStores: staff.storeIds === null };
    if (tenant !== undefined) access.currency = tenant.currency;
  });
  return access;
}

export async function isModuleOn(tx: Tx, tenantId: Id<"Tenant">, module: ModuleName): Promise<boolean> {
  const rows = await tx
    .select({ module: tenantModules.module })
    .from(tenantModules)
    .where(
      and(eq(tenantModules.tenantId, tenantId), eq(tenantModules.module, module), eq(tenantModules.enabled, true)),
    );
  return rows.length > 0;
}
