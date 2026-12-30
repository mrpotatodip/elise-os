import { Hono } from "hono";
import { CreateStaffBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { createStaffSvc } from "#/modules/staff/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post("/", zValidator("json", CreateStaffBodySchema), async (c) => {
  const data = await runEffect(createStaffSvc(c.get("deps"), c.get("tx"), c.get("staff"), c.req.valid("json")));
  return c.json({ data, error: null }, 201);
});

export default app;
