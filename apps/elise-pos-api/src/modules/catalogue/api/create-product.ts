import { Hono } from "hono";
import { CreateProductBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { zValidator } from "#/lib/zod-validator";
import { createProductSvc } from "#/modules/catalogue/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post("/products", requirePermission("catalogue.manage"), zValidator("json", CreateProductBodySchema), async (c) => {
  const body = c.req.valid("json");
  const data = await runEffect(createProductSvc(c.get("tx"), c.get("staff"), c.get("deps").newId, body));
  return c.json({ data, error: null }, 201);
});

export default app;
