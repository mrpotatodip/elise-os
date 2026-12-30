import { Hono } from "hono";
import { CreatePriceRowBodySchema, PriceListParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { zValidator } from "#/lib/zod-validator";
import { createPriceRowSvc } from "#/modules/prices/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post(
  "/price-lists/:priceListId/price-rows",
  requirePermission("price.manage"),
  zValidator("param", PriceListParamSchema),
  zValidator("json", CreatePriceRowBodySchema),
  async (c) => {
    const row = { ...c.req.valid("json"), priceListId: c.req.valid("param").priceListId };
    const data = await runEffect(createPriceRowSvc(c.get("tx"), c.get("staff"), c.get("deps").newId, row));
    return c.json({ data, error: null }, 201);
  },
);

export default app;
