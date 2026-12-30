import { Hono } from "hono";
import { SetStaffPinBodySchema, StaffParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { setStaffPinSvc } from "#/modules/staff/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.put(
  "/:staffId/pin",
  zValidator("param", StaffParamSchema),
  zValidator("json", SetStaffPinBodySchema),
  async (c) => {
    const { staffId } = c.req.valid("param");
    const { pin } = c.req.valid("json");
    const data = await runEffect(setStaffPinSvc(c.get("tx"), c.get("staff"), staffId, pin));
    return c.json({ data, error: null });
  },
);

export default app;
