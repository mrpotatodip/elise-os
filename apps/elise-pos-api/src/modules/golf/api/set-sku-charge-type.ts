import { Hono } from "hono";
import { SkuChargeTypeBodySchema, SkuParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { zValidator } from "#/lib/zod-validator";
import { setSkuChargeTypeSvc } from "#/modules/golf/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.patch(
  "/skus/:skuId",
  requirePermission("catalogue.manage"),
  zValidator("param", SkuParamSchema),
  zValidator("json", SkuChargeTypeBodySchema),
  async (c) => {
    const { skuId } = c.req.valid("param");
    const body = c.req.valid("json");
    const data = await runEffect(setSkuChargeTypeSvc(c.get("tx"), c.get("staff"), skuId, body));
    return c.json({ data, error: null });
  },
);

export default app;
