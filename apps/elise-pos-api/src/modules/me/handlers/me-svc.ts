import { Effect } from "effect";
import { parseId } from "@repo/core";
import { listStaffTenants, setSessionTenant, staffAccess } from "@repo/db";

import type { Me, SelectedTenant } from "@repo/contracts";
import type { Id } from "@repo/core";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, NotFound } from "#/lib/effect-runner";
import type { Session } from "#/types/app-env";

const staffTenants = (deps: AppDeps, session: Session) =>
  dbQuery(() => deps.authDb((db) => listStaffTenants(db, session.login.id, deps.now())));

const accessIn = (deps: AppDeps, session: Session, tenantId: Id<"Tenant">) =>
  dbQuery(() => deps.tenantDb((db) => staffAccess(db, { tenantId, loginId: session.login.id, at: deps.now() })));

export const getMeSvc = (deps: AppDeps, session: Session): Effect.Effect<Me, DbError> =>
  Effect.gen(function* () {
    const tenants = yield* staffTenants(deps, session);
    const tenantId = tenants.find((tenant) => tenant.id === session.tenantId)?.id;
    const access =
      tenantId === undefined
        ? { permissions: [], modules: [], allStores: false }
        : yield* accessIn(deps, session, parseId<"Tenant">(tenantId));
    return { login: session.login, tenants, tenantId: tenantId ?? null, ...access };
  });

export const selectTenantSvc = (
  deps: AppDeps,
  session: Session,
  chosen: string,
): Effect.Effect<SelectedTenant, DbError | NotFound> =>
  Effect.gen(function* () {
    const tenantId = parseId<"Tenant">(chosen);
    const tenants = yield* staffTenants(deps, session);
    if (!tenants.some((tenant) => tenant.id === tenantId)) return yield* new NotFound();
    yield* dbQuery(() => deps.authDb((db) => setSessionTenant(db, session.login.id, session.sessionId, tenantId)));
    return { tenantId };
  });
