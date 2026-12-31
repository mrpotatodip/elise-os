import { Hono } from "hono";
import { OpenShiftBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { openShiftSvc } from "#/modules/shifts/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post("/shifts", zValidator("json", OpenShiftBodySchema), async (c) => {
  const body = c.req.valid("json");
  const data = await runEffect(openShiftSvc(c.get("deps"), c.get("tx"), c.get("terminal"), c.get("staff"), body));
  return c.json({ data, error: null }, 201);
});

export default app;
