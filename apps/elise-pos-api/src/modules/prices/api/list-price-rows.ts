import { Hono } from "hono";
import { PriceListParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { listPriceRowsSvc } from "#/modules/prices/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/price-lists/:priceListId/price-rows", zValidator("param", PriceListParamSchema), async (c) => {
  const { priceListId } = c.req.valid("param");
  const data = await runEffect(listPriceRowsSvc(c.get("deps"), c.get("tx"), c.get("staff"), priceListId));
  return c.json({ data, error: null });
});

export default app;
