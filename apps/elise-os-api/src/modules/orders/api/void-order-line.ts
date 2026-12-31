import { Hono } from "hono";
import { OrderLineParamSchema, VoidOrderLineBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { voidOrderLineSvc } from "#/modules/orders/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.patch(
  "/orders/:orderId/lines/:lineId",
  zValidator("param", OrderLineParamSchema),
  zValidator("json", VoidOrderLineBodySchema),
  async (c) => {
    const { orderId, lineId } = c.req.valid("param");
    const body = c.req.valid("json");
    const data = await runEffect(
      voidOrderLineSvc(c.get("deps"), c.get("tx"), c.get("terminal"), c.get("staff"), orderId, lineId, body),
    );
    return c.json({ data, error: null });
  },
);

export default app;
