import { Hono } from "hono";
import { SkuParamSchema, UpdateSkuBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { zValidator } from "#/lib/zod-validator";
import { updateSkuSvc } from "#/modules/catalogue/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.patch(
  "/skus/:skuId",
  requirePermission("catalogue.manage"),
  zValidator("param", SkuParamSchema),
  zValidator("json", UpdateSkuBodySchema),
  async (c) => {
    const { skuId } = c.req.valid("param");
    const data = await runEffect(updateSkuSvc(c.get("tx"), c.get("staff"), skuId, c.req.valid("json")));
    return c.json({ data, error: null });
  },
);

export default app;
