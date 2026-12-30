import { Hono } from "hono";
import { CreateCategoryBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { zValidator } from "#/lib/zod-validator";
import { createCategorySvc } from "#/modules/catalogue/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post(
  "/categories",
  requirePermission("catalogue.manage"),
  zValidator("json", CreateCategoryBodySchema),
  async (c) => {
    const body = c.req.valid("json");
    const data = await runEffect(createCategorySvc(c.get("tx"), c.get("staff"), c.get("deps").newId, body));
    return c.json({ data, error: null }, 201);
  },
);

export default app;
