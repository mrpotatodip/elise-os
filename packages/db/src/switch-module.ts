import { and, asc, eq } from "drizzle-orm";

import { moduleListProblems } from "@repo/core";

import type { Id } from "@repo/core";

import type { Db } from "./database.ts";
import { DB_MODULES, type DbModules } from "./module-wiring.ts";
import { listOnModules, type ModuleName } from "./modules.ts";
import type { PosSetup } from "./price-lists.ts";
import { accessRoles, tenantModules, tenants } from "./schema/index.ts";
import { withPlatform } from "./with-platform.ts";

export type SwitchOn = {
  readonly tenantId: Id<"Tenant">;
  readonly module: string;
  // -----
  // The permission role that receives the module's permissions, by name.
  // -----
  readonly role: string | undefined;
  readonly pos: PosSetup;
};

export async function switchModuleOn<Database extends Db>(
  db: Database,
  { tenantId, module, role, pos }: SwitchOn,
  modules: DbModules = DB_MODULES,
): Promise<void> {
  const target = modules[module];
  if (target === undefined) throw new Error(`there is no module ${module}`);
  // SAFETY: the name is a key of the set, and the tenant_modules_module check refuses any other.
  const name = module as ModuleName;
  await withPlatform(db, async (tx) => {
    const refused = `Cannot switch ${module} on`;
    const [tenant] = await tx.select({ id: tenants.id }).from(tenants).where(eq(tenants.id, tenantId));
    if (tenant === undefined) throw new Error(`${refused}: there is no tenant ${tenantId}`);
    const on: readonly string[] = await listOnModules(tx, tenantId);
    const problems = needsProblems(on, module, modules);
    if (problems.length > 0) throw new Error(`${refused}: ${problems.join("; ")}`);
    const roles = await tx
      .select({ id: accessRoles.id, name: accessRoles.name, permissions: accessRoles.permissions })
      .from(accessRoles)
      .where(eq(accessRoles.tenantId, tenantId))
      .orderBy(asc(accessRoles.name));
    const names = roles.map((each) => each.name).join(", ");
    if (role === undefined)
      throw new Error(`${refused}: name the role that receives its permissions, one of: ${names}`);
    const found = roles.find((each) => each.name === role);
    if (found === undefined) throw new Error(`${refused}: there is no role ${role}, only: ${names}`);

    if (!on.includes(module)) {
      await tx
        .insert(tenantModules)
        .values({ tenantId, module: name })
        .onConflictDoUpdate({ target: [tenantModules.tenantId, tenantModules.module], set: { enabled: true } });
      await target.setup(tx, tenantId, { pos });
    }
    const missing = target.manifest.permissions.filter((permission) => !found.permissions.includes(permission));
    if (missing.length === 0) return;
    await tx
      .update(accessRoles)
      .set({ permissions: [...found.permissions, ...missing] })
      .where(and(eq(accessRoles.tenantId, tenantId), eq(accessRoles.id, found.id)));
  });
}

export type SwitchOff = {
  readonly tenantId: Id<"Tenant">;
  readonly module: string;
};

export async function switchModuleOff<Database extends Db>(
  db: Database,
  { tenantId, module }: SwitchOff,
  modules: DbModules = DB_MODULES,
): Promise<void> {
  const target = modules[module];
  if (target === undefined) throw new Error(`there is no module ${module}`);
  // SAFETY: the name is a key of the set, and the tenant_modules_module check refuses any other.
  const name = module as ModuleName;
  await withPlatform(db, async (tx) => {
    const refused = `Cannot switch ${module} off`;
    const [tenant] = await tx.select({ id: tenants.id }).from(tenants).where(eq(tenants.id, tenantId));
    if (tenant === undefined) throw new Error(`${refused}: there is no tenant ${tenantId}`);
    const on: readonly string[] = await listOnModules(tx, tenantId);
    if (!on.includes(module)) return;
    const stayingOn = Object.values(modules)
      .map((each) => each.manifest)
      .filter((manifest) => manifest.name !== module && on.includes(manifest.name));
    const problems = moduleListProblems(stayingOn);
    if (problems.length > 0) throw new Error(`${refused}: ${problems.join("; ")}`);
    const work = await target.unfinished(tx, tenantId);
    if (work.length > 0) throw new Error(`${refused}: finish this first: ${work.join("; ")}`);
    await tx
      .update(tenantModules)
      .set({ enabled: false })
      .where(and(eq(tenantModules.tenantId, tenantId), eq(tenantModules.module, name)));
  });
}

function needsProblems(on: readonly string[], module: string, modules: DbModules): string[] {
  const after = Object.values(modules)
    .map((each) => each.manifest)
    .filter((manifest) => manifest.name === module || on.includes(manifest.name));
  return moduleListProblems(after);
}
