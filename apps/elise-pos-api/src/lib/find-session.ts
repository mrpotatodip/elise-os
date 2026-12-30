import { parseId } from "@repo/core";

import type { AppDeps } from "#/lib/app-deps";
import { onAuth } from "#/lib/auth";
import type { Session } from "#/types/app-env";

export async function findSession(deps: AppDeps, headers: Headers): Promise<Session | null> {
  const found = await onAuth(deps, (auth) => auth.api.getSession({ headers }));
  if (found === null) return null;
  const { session, user } = found;
  return {
    sessionId: session.id,
    login: { id: parseId<"Login">(user.id), email: user.email, name: user.name },
    tenantId: session.activeTenantId ? parseId<"Tenant">(session.activeTenantId) : null,
  };
}
