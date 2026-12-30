import { createMiddleware } from "hono/factory";
import { withStaffTenant } from "@repo/db";

import { ForbiddenError } from "#/lib/errors";
import type { AppEnv } from "#/types/app-env";

export class RolledBack extends Error {}

const noTenant = () => new ForbiddenError("Pick a tenant where you are active staff", "NO_TENANT");

// -----
// Everything after this middleware runs inside one tenant transaction. The
// tenant is the session's, and nothing in the request can change it (tenancy
// 2.3). A request that failed rolls back.
// -----
export const tenantSession = createMiddleware<AppEnv>(async (c, next) => {
  const deps = c.get("deps");
  const { tenantId, login } = c.get("session");
  if (tenantId === null) throw noTenant();
  const request = { tenantId, loginId: login.id, at: deps.now() };
  try {
    const { refused } = await deps.tenantDb((db) =>
      withStaffTenant(db, request, async (tx, staff) => {
        c.set("tx", tx);
        c.set("staff", staff);
        await next();
        if (c.error !== undefined) throw new RolledBack();
      }),
    );
    if (refused) throw noTenant();
  } catch (error) {
    if (!(error instanceof RolledBack)) throw error;
  }
});
