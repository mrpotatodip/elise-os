import { Hono } from "hono";
import { StaffParamSchema, UpdateStaffBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { endStaffSvc } from "#/modules/staff/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.patch("/:staffId", zValidator("param", StaffParamSchema), zValidator("json", UpdateStaffBodySchema), async (c) => {
  const { staffId } = c.req.valid("param");
  const { endedAt } = c.req.valid("json");
  const data = await runEffect(endStaffSvc(c.get("deps"), c.get("tx"), c.get("staff"), staffId, endedAt));
  return c.json({ data, error: null });
});

export default app;
