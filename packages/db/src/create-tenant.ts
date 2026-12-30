import { eq } from "drizzle-orm";

import { CORE_PERMISSIONS, parseId } from "@repo/core";
import { POS_PERMISSIONS } from "@repo/pos";

import type { Id, LocalTime, TimeZone } from "@repo/core";

import type { Db, Tx } from "./database.ts";
import type { ModuleName } from "./modules.ts";
import { insertPosSetup, type PosSetup } from "./price-lists.ts";
import {
  accessRoles,
  parties,
  partyPersons,
  partyStaff,
  platformAccounts,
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
  readonly modules: readonly ModuleName[];
  readonly pos: PosSetup;
  readonly manager: NewManager;
};

async function findOrCreateLogin(tx: Tx, { name, login }: NewManager): Promise<Id<"Login">> {
  const email = login.email.toLowerCase();
  const [created] = await tx
    .insert(platformLogins)
    .values({ id: login.id, name, email })
    .onConflictDoNothing({ target: platformLogins.email })
    .returning({ id: platformLogins.id });
  if (created === undefined) {
    const [existing] = await tx
      .select({ id: platformLogins.id })
      .from(platformLogins)
      .where(eq(platformLogins.email, email));
    if (existing === undefined) throw new Error("The login insert and lookup both returned no row");
    return parseId<"Login">(existing.id);
  }
  await tx.insert(platformAccounts).values({
    id: login.accountId,
    userId: login.id,
    accountId: login.id,
    providerId: "credential",
    password: login.passwordHash,
  });
  return login.id;
}

export function createTenant<Database extends Db>(db: Database, tenant: NewTenant) {
  const { tenantId, name, currency, store, modules, pos, manager } = tenant;
  return withPlatform(db, async (tx) => {
    await tx.insert(tenants).values({ id: tenantId, name, currency });
    await tx.insert(tenantStores).values({
      tenantId,
      id: store.id,
      name: store.name,
      timezone: store.timezone,
      dayCutoffMinutes: store.dayCutoff,
    });
    if (modules.length > 0) {
      await tx.insert(tenantModules).values(modules.map((module) => ({ tenantId, module })));
    }
    await insertPosSetup(tx, tenantId, pos);
    const loginId = await findOrCreateLogin(tx, manager);
    const { partyId, roleId } = manager;
    await tx.insert(parties).values({ tenantId, id: partyId, kind: "person", displayName: manager.name });
    await tx.insert(partyPersons).values({ tenantId, partyId, loginId });
    const permissions = [...CORE_PERMISSIONS, ...(modules.includes("pos") ? POS_PERMISSIONS : [])];
    await tx.insert(accessRoles).values({ tenantId, id: roleId, name: "Manager", permissions });
    await tx.insert(partyStaff).values({ tenantId, partyId, roleId });
    return { loginId };
  });
}
