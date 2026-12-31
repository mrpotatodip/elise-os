import { Hono } from "hono";
import { CreateBundleBodySchema, SkuParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { zValidator } from "#/lib/zod-validator";
import { createBundleSvc } from "#/modules/catalogue/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post(
  "/skus/:skuId/bundle",
  requirePermission("catalogue.manage"),
  zValidator("param", SkuParamSchema),
  zValidator("json", CreateBundleBodySchema),
  async (c) => {
    const bundle = { ...c.req.valid("json"), skuId: c.req.valid("param").skuId };
    const data = await runEffect(createBundleSvc(c.get("tx"), c.get("staff"), c.get("deps").now, bundle));
    return c.json({ data, error: null }, 201);
  },
);

export default app;
