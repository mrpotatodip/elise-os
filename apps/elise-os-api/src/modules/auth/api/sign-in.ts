import { Hono } from "hono";
import { SignInBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { signInSvc } from "#/modules/auth/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post("/sign-in/email", zValidator("json", SignInBodySchema), (c) =>
  runEffect(signInSvc(c.get("deps"), c.req.raw, c.req.valid("json"))),
);

export default app;
