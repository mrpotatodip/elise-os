import { Hono } from "hono";
import { PassportParamSchema, SetCartBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { setCartSvc } from "#/modules/golf/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.put(
  "/golf/passports/:orderId/cart",
  zValidator("param", PassportParamSchema),
  zValidator("json", SetCartBodySchema),
  async (c) => {
    const { orderId } = c.req.valid("param");
    const body = c.req.valid("json");
    const data = await runEffect(setCartSvc(c.get("tx"), c.get("terminal"), c.get("staff"), orderId, body));
    return c.json({ data, error: null });
  },
);

export default app;
