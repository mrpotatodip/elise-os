import { Hono } from "hono";
import { SkuParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { getBundleSvc } from "#/modules/catalogue/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/skus/:skuId/bundle", zValidator("param", SkuParamSchema), async (c) => {
  const { skuId } = c.req.valid("param");
  const data = await runEffect(getBundleSvc(c.get("tx"), c.get("staff"), skuId));
  return c.json({ data, error: null });
});

export default app;
