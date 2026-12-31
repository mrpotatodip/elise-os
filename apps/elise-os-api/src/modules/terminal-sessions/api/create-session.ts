import { Hono } from "hono";
import { SignInStaffBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { signInStaffSvc } from "#/modules/terminal-sessions/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post("/session", zValidator("json", SignInStaffBodySchema), async (c) => {
  const body = c.req.valid("json");
  const data = await runEffect(signInStaffSvc(c.get("deps"), c.get("tx"), c.get("terminal"), body));
  return c.json({ data, error: null }, 201);
});

export default app;
