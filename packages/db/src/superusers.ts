import { asc, eq } from "drizzle-orm";

import type { Id } from "@repo/core";

import type { Db } from "./database.ts";
import { accessRoles, platformLogins, platformSuperusers, tenantModules, tenants } from "./schema/index.ts";
import { withAuth } from "./with-auth.ts";
import { withPlatform } from "./with-platform.ts";

export function setSuperuser<Database extends Db>(db: Database, email: string, superuser: boolean) {
  return withPlatform(db, async (tx) => {
    const [login] = await tx
      .select({ id: platformLogins.id })
      .from(platformLogins)
      .where(eq(platformLogins.email, email.toLowerCase()));
    if (login === undefined) return false;
    if (superuser) await tx.insert(platformSuperusers).values({ loginId: login.id }).onConflictDoNothing();
    else await tx.delete(platformSuperusers).where(eq(platformSuperusers.loginId, login.id));
    return true;
  });
}

export function listTenantModules<Database extends Db>(db: Database) {
  return withPlatform(db, async (tx) => {
    const all = await tx
      .select({ id: tenants.id, name: tenants.name })
      .from(tenants)
      .orderBy(asc(tenants.name), asc(tenants.id));
    const on = await tx
      .select({ tenantId: tenantModules.tenantId, module: tenantModules.module })
      .from(tenantModules)
      .where(eq(tenantModules.enabled, true))
      .orderBy(asc(tenantModules.module));
    const roles = await tx
      .select({ tenantId: accessRoles.tenantId, name: accessRoles.name })
      .from(accessRoles)
      .orderBy(asc(accessRoles.name));
    return all.map(({ id, name }) => ({
      id,
      name,
      modules: on.filter((row) => row.tenantId === id).map((row) => row.module),
      roles: roles.filter((row) => row.tenantId === id).map((row) => row.name),
    }));
  });
}

export function isSuperuser<Database extends Db>(db: Database, loginId: Id<"Login">) {
  return withAuth(db, loginId, async (tx) => {
    const rows = await tx
      .select({ loginId: platformSuperusers.loginId })
      .from(platformSuperusers)
      .where(eq(platformSuperusers.loginId, loginId));
    return rows.length > 0;
  });
}
