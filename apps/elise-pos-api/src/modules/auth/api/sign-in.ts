import { Hono } from "hono";
import { SignInBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { forwardToAuthSvc } from "#/modules/auth/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post("/sign-in/email", zValidator("json", SignInBodySchema), (c) =>
  runEffect(forwardToAuthSvc(c.get("deps"), c.req.raw, JSON.stringify(c.req.valid("json")))),
);

export default app;
