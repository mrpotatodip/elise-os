import { Hono } from "hono";
import { CreateSkuBodySchema, ProductParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { zValidator } from "#/lib/zod-validator";
import { createSkuSvc } from "#/modules/catalogue/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post(
  "/products/:productId/skus",
  requirePermission("catalogue.manage"),
  zValidator("param", ProductParamSchema),
  zValidator("json", CreateSkuBodySchema),
  async (c) => {
    const sku = { ...c.req.valid("json"), productId: c.req.valid("param").productId };
    const data = await runEffect(createSkuSvc(c.get("tx"), c.get("staff"), c.get("deps").newId, sku));
    return c.json({ data, error: null }, 201);
  },
);

export default app;
