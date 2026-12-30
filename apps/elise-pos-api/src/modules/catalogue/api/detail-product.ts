import { Hono } from "hono";
import { ProductParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { getProductSvc } from "#/modules/catalogue/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/products/:productId", zValidator("param", ProductParamSchema), async (c) => {
  const { productId } = c.req.valid("param");
  const data = await runEffect(getProductSvc(c.get("tx"), c.get("staff"), productId));
  return c.json({ data, error: null });
});

export default app;
