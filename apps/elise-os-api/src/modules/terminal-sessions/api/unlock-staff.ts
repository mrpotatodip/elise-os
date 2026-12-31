import { Hono } from "hono";
import { StaffParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { zValidator } from "#/lib/zod-validator";
import { unlockStaffSvc } from "#/modules/terminal-sessions/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.delete(
  "/staff/:staffId/pin-lock",
  requirePermission("staff.manage"),
  zValidator("param", StaffParamSchema),
  async (c) => {
    const { staffId } = c.req.valid("param");
    const data = await runEffect(unlockStaffSvc(c.get("tx"), c.get("terminal"), c.get("staff"), staffId));
    return c.json({ data, error: null });
  },
);

export default app;
