import { Hono } from "hono";

import { runEffect } from "#/lib/effect-runner";
import { forwardToAuthSvc } from "#/modules/auth/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post("/sign-out", (c) => runEffect(forwardToAuthSvc(c.get("deps"), c.req.raw, "{}")));

export default app;
