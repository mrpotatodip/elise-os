import { Hono } from "hono";
import { AddOrderLineBodySchema, OrderParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { addOrderLineSvc } from "#/modules/orders/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post(
  "/orders/:orderId/lines",
  zValidator("param", OrderParamSchema),
  zValidator("json", AddOrderLineBodySchema),
  async (c) => {
    const { orderId } = c.req.valid("param");
    const body = c.req.valid("json");
    const data = await runEffect(
      addOrderLineSvc(c.get("deps"), c.get("tx"), c.get("terminal"), c.get("staff"), orderId, body),
    );
    return c.json({ data, error: null }, 201);
  },
);

export default app;
