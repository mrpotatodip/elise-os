import { Hono } from "hono";
import { PassportParamSchema, SetCaddieBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { setCaddieSvc } from "#/modules/golf/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.put(
  "/golf/passports/:orderId/caddie",
  zValidator("param", PassportParamSchema),
  zValidator("json", SetCaddieBodySchema),
  async (c) => {
    const { orderId } = c.req.valid("param");
    const { caddieId } = c.req.valid("json");
    const data = await runEffect(setCaddieSvc(c.get("tx"), c.get("terminal"), orderId, caddieId));
    return c.json({ data, error: null });
  },
);

export default app;
