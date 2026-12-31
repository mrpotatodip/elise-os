import { Hono } from "hono";
import { CreateInviteBodySchema, StaffParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { createInviteSvc } from "#/modules/staff/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post(
  "/:staffId/invites",
  zValidator("param", StaffParamSchema),
  zValidator("json", CreateInviteBodySchema),
  async (c) => {
    const { staffId } = c.req.valid("param");
    const body = c.req.valid("json");
    const data = await runEffect(createInviteSvc(c.get("deps"), c.get("tx"), c.get("staff"), staffId, body));
    return c.json({ data, error: null }, 201);
  },
);

export default app;
