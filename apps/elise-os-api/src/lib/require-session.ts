import { createMiddleware } from "hono/factory";

import { UnauthorizedError } from "#/lib/errors";
import { findSession } from "#/lib/find-session";
import type { AppEnv } from "#/types/app-env";

export const requireSession = createMiddleware<AppEnv>(async (c, next) => {
  const session = await findSession(c.get("deps"), c.req.raw.headers);
  if (session === null) throw new UnauthorizedError();
  c.set("session", session);
  await next();
});
