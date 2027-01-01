import { Hono } from "hono";
import { CreateMembershipBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { zValidator } from "#/lib/zod-validator";
import { createMembershipSvc } from "#/modules/golf/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post(
  "/memberships",
  requirePermission("membership.manage"),
  zValidator("json", CreateMembershipBodySchema),
  async (c) => {
    const { newId } = c.get("deps");
    const data = await runEffect(createMembershipSvc(c.get("tx"), c.get("staff"), newId, c.req.valid("json")));
    return c.json({ data, error: null }, 201);
  },
);

export default app;
