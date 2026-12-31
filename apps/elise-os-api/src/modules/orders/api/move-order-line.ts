import { Hono } from "hono";
import { MoveOrderLineBodySchema, OrderLineParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { moveOrderLineSvc } from "#/modules/orders/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post(
  "/orders/:orderId/lines/:lineId/transfers",
  zValidator("param", OrderLineParamSchema),
  zValidator("json", MoveOrderLineBodySchema),
  async (c) => {
    const { orderId, lineId } = c.req.valid("param");
    const body = c.req.valid("json");
    const data = await runEffect(moveOrderLineSvc(c.get("tx"), c.get("terminal"), orderId, lineId, body));
    return c.json({ data, error: null }, 201);
  },
);

export default app;
