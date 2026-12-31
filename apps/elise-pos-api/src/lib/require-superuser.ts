import { isSuperuser } from "@repo/db";
import { createMiddleware } from "hono/factory";

import { NotFoundError } from "#/lib/errors";
import { findSession } from "#/lib/find-session";
import type { AppEnv } from "#/types/app-env";

// -----
// Anyone but a superuser is told the route does not exist, and so is everyone
// while no platform connection is configured (ADR 0038).
// -----
export const requireSuperuser = createMiddleware<AppEnv>(async (c, next) => {
  const deps = c.get("deps");
  if (deps.platformDb === null) throw new NotFoundError();
  const session = await findSession(deps, c.req.raw.headers);
  if (session === null) throw new NotFoundError();
  if (!(await deps.authDb((db) => isSuperuser(db, session.login.id)))) throw new NotFoundError();
  c.set("session", session);
  await next();
});
