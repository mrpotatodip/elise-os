import { Hono } from "hono";
import { OpenOrderBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { openOrderSvc } from "#/modules/orders/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post("/orders", zValidator("json", OpenOrderBodySchema), async (c) => {
  const body = c.req.valid("json");
  const data = await runEffect(openOrderSvc(c.get("deps"), c.get("tx"), c.get("terminal"), c.get("staff"), body));
  return c.json({ data, error: null }, 201);
});

export default app;
