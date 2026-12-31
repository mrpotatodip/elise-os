import { Hono } from "hono";
import { ProductQuerySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { listProductsSvc } from "#/modules/catalogue/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/products", zValidator("query", ProductQuerySchema), async (c) => {
  const data = await runEffect(listProductsSvc(c.get("tx"), c.get("staff"), c.get("deps").now, c.req.valid("query")));
  return c.json({ data, error: null });
});

export default app;
