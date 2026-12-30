import { Hono } from "hono";
import { PriceListParamSchema, UpdatePriceListBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { zValidator } from "#/lib/zod-validator";
import { updatePriceListSvc } from "#/modules/prices/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.patch(
  "/price-lists/:priceListId",
  requirePermission("price.manage"),
  zValidator("param", PriceListParamSchema),
  zValidator("json", UpdatePriceListBodySchema),
  async (c) => {
    const { priceListId } = c.req.valid("param");
    const data = await runEffect(updatePriceListSvc(c.get("tx"), c.get("staff"), priceListId, c.req.valid("json")));
    return c.json({ data, error: null });
  },
);

export default app;
