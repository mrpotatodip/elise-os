import { Hono } from "hono";
import { CreateModifierGroupBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { zValidator } from "#/lib/zod-validator";
import { createModifierGroupSvc } from "#/modules/catalogue/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post(
  "/modifier-groups",
  requirePermission("catalogue.manage"),
  zValidator("json", CreateModifierGroupBodySchema),
  async (c) => {
    const body = c.req.valid("json");
    const data = await runEffect(createModifierGroupSvc(c.get("tx"), c.get("staff"), c.get("deps").newId, body));
    return c.json({ data, error: null }, 201);
  },
);

export default app;
