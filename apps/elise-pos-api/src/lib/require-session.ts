import { createMiddleware } from "hono/factory";
import { parseId } from "@repo/core";

import { onAuth } from "#/lib/auth";
import { UnauthorizedError } from "#/lib/errors";
import type { AppEnv } from "#/types/app-env";

export const requireSession = createMiddleware<AppEnv>(async (c, next) => {
  const found = await onAuth(c.get("deps"), (auth) => auth.api.getSession({ headers: c.req.raw.headers }));
  if (found === null) throw new UnauthorizedError();
  const { session, user } = found;
  c.set("session", {
    sessionId: session.id,
    login: { id: parseId<"Login">(user.id), email: user.email, name: user.name },
    tenantId: session.activeTenantId ? parseId<"Tenant">(session.activeTenantId) : null,
  });
  await next();
});
