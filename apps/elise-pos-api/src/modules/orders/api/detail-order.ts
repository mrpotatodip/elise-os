import { Hono } from "hono";
import { OrderParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { getOrderSvc } from "#/modules/orders/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/orders/:orderId", zValidator("param", OrderParamSchema), async (c) => {
  const { orderId } = c.req.valid("param");
  const data = await runEffect(getOrderSvc(c.get("tx"), c.get("terminal"), orderId));
  return c.json({ data, error: null });
});

export default app;
