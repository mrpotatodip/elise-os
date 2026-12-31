import { eq } from "drizzle-orm";

import { moduleListProblems, parseId } from "@repo/core";
import { grantablePermissions } from "@repo/modules";

import type { Id, LocalTime, TimeZone } from "@repo/core";

import type { Db, Tx } from "./database.ts";
import { insertLogin } from "./logins.ts";
import { DB_MODULES, type DbModule, type DbModules } from "./module-wiring.ts";
import type { ModuleName } from "./modules.ts";
import type { PosSetup } from "./price-lists.ts";
import {
  accessRoles,
  parties,
  partyPersons,
  partyStaff,
  platformLogins,
  tenantModules,
  tenants,
  tenantStores,
} from "./schema/index.ts";
import { withPlatform } from "./with-platform.ts";

export type NewManager = {
  readonly partyId: Id<"Staff">;
  readonly name: string;
  readonly roleId: Id<"Role">;
  readonly login: {
    readonly id: Id<"Login">;
    readonly accountId: Id<"Account">;
    readonly email: string;
    readonly passwordHash: string;
  };
};

export type NewTenant = {
  readonly tenantId: Id<"Tenant">;
  readonly name: string;
  readonly currency: string;
  readonly store: {
    readonly id: Id<"Store">;
    readonly name: string;
    readonly timezone: TimeZone;
    readonly dayCutoff: LocalTime;
  };
  readonly modules: readonly string[];
  readonly pos: PosSetup;
  readonly manager: NewManager;
};

async function findOrCreateLogin(tx: Tx, { name, login }: NewManager): Promise<Id<"Login">> {
  const created = await insertLogin(tx, name, login);
  if (created !== null) return created;
  const [existing] = await tx
    .select({ id: platformLogins.id })
    .from(platformLogins)
    .where(eq(platformLogins.email, login.email.toLowerCase()));
  if (existing === undefined) throw new Error("The login insert and lookup both returned no row");
  return parseId<"Login">(existing.id);
}

function chosenModules(names: readonly string[], modules: DbModules): DbModule[] {
  const unknown = names.filter((name) => !Object.hasOwn(modules, name));
  const chosen = Object.values(modules).filter((module) => names.includes(module.manifest.name));
  const problems = [
    ...unknown.map((name) => `there is no module ${name}`),
    ...moduleListProblems(chosen.map((module) => module.manifest)),
  ];
  if (problems.length > 0) throw new Error(`Cannot create the tenant: ${problems.join("; ")}`);
  return chosen;
}

export async function createTenant<Database extends Db>(
  db: Database,
  tenant: NewTenant,
  modules: DbModules = DB_MODULES,
) {
  const { tenantId, name, currency, store, pos, manager } = tenant;
  const chosen = chosenModules(tenant.modules, modules);
  const manifests = chosen.map((module) => module.manifest);
  return withPlatform(db, async (tx) => {
    await tx.insert(tenants).values({ id: tenantId, name, currency });
    await tx.insert(tenantStores).values({
      tenantId,
      id: store.id,
      name: store.name,
      timezone: store.timezone,
      dayCutoffMinutes: store.dayCutoff,
    });
    if (tenant.modules.length > 0) {
      // SAFETY: each name is a key of the set, and the tenant_modules_module check refuses any other.
      await tx
        .insert(tenantModules)
        .values(tenant.modules.map((module) => ({ tenantId, module: module as ModuleName })));
    }
    for (const module of chosen) await module.setup(tx, tenantId, { pos });
    const loginId = await findOrCreateLogin(tx, manager);
    const { partyId, roleId } = manager;
    await tx.insert(parties).values({ tenantId, id: partyId, kind: "person", displayName: manager.name });
    await tx.insert(partyPersons).values({ tenantId, partyId, loginId });
    const permissions = [...grantablePermissions(tenant.modules, manifests)];
    await tx.insert(accessRoles).values({ tenantId, id: roleId, name: "Manager", permissions });
    await tx.insert(partyStaff).values({ tenantId, partyId, roleId });
    return { loginId };
  });
}
