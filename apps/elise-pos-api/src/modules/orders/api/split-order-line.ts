import { Hono } from "hono";
import { OrderLineParamSchema, SplitOrderLineBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { splitOrderLineSvc } from "#/modules/orders/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post(
  "/orders/:orderId/lines/:lineId/splits",
  zValidator("param", OrderLineParamSchema),
  zValidator("json", SplitOrderLineBodySchema),
  async (c) => {
    const { orderId, lineId } = c.req.valid("param");
    const body = c.req.valid("json");
    const data = await runEffect(
      splitOrderLineSvc(c.get("deps"), c.get("tx"), c.get("terminal"), orderId, lineId, body),
    );
    return c.json({ data, error: null }, 201);
  },
);

export default app;
