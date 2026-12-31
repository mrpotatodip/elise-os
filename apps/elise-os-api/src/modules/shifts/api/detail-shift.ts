import { Hono } from "hono";
import { ShiftParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { zValidator } from "#/lib/zod-validator";
import { readShiftSvc } from "#/modules/shifts/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/shifts/:shiftId", requirePermission("report.view"), zValidator("param", ShiftParamSchema), async (c) => {
  const { shiftId } = c.req.valid("param");
  const data = await runEffect(readShiftSvc(c.get("tx"), c.get("staff"), shiftId));
  return c.json({ data, error: null });
});

export default app;
