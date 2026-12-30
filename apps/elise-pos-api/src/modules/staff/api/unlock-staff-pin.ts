import { Hono } from "hono";
import { StaffParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { unlockStaffPinSvc } from "#/modules/staff/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.delete("/:staffId/pin-lock", zValidator("param", StaffParamSchema), async (c) => {
  const { staffId } = c.req.valid("param");
  const data = await runEffect(unlockStaffPinSvc(c.get("tx"), c.get("staff"), staffId));
  return c.json({ data, error: null });
});

export default app;
