import { Hono } from "hono";
import { ProductParamSchema, UpdateProductBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { zValidator } from "#/lib/zod-validator";
import { updateProductSvc } from "#/modules/catalogue/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.patch(
  "/products/:productId",
  requirePermission("catalogue.manage"),
  zValidator("param", ProductParamSchema),
  zValidator("json", UpdateProductBodySchema),
  async (c) => {
    const { productId } = c.req.valid("param");
    const data = await runEffect(updateProductSvc(c.get("tx"), c.get("staff"), productId, c.req.valid("json")));
    return c.json({ data, error: null });
  },
);

export default app;
