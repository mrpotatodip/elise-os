import { Effect } from "effect";
import { parseId } from "@repo/core";
import { listStaffTenants, setSessionTenant } from "@repo/db";

import type { Me, SelectedTenant } from "@repo/contracts";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, NotFound } from "#/lib/effect-runner";
import type { Session } from "#/types/app-env";

const staffTenants = (deps: AppDeps, session: Session) =>
  dbQuery(() => deps.authDb((db) => listStaffTenants(db, session.login.id, deps.now())));

export const getMeSvc = (deps: AppDeps, session: Session): Effect.Effect<Me, DbError> =>
  Effect.map(staffTenants(deps, session), (tenants) => ({
    login: session.login,
    tenants,
    tenantId: tenants.some((tenant) => tenant.id === session.tenantId) ? session.tenantId : null,
  }));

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
