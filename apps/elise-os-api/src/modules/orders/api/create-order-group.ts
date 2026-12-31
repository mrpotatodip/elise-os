import { Hono } from "hono";
import { CreateOrderGroupBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { createOrderGroupSvc } from "#/modules/orders/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post("/order-groups", zValidator("json", CreateOrderGroupBodySchema), async (c) => {
  const data = await runEffect(createOrderGroupSvc(c.get("tx"), c.get("terminal"), c.req.valid("json")));
  return c.json({ data, error: null }, 201);
});

export default app;
