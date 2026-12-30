import { Hono } from "hono";
import { ExtendRoundBodySchema, PassportParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { extendRoundSvc } from "#/modules/golf/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.put(
  "/golf/passports/:orderId/holes",
  zValidator("param", PassportParamSchema),
  zValidator("json", ExtendRoundBodySchema),
  async (c) => {
    const { orderId } = c.req.valid("param");
    const data = await runEffect(extendRoundSvc(c.get("tx"), c.get("terminal"), orderId, c.req.valid("json")));
    return c.json({ data, error: null });
  },
);

export default app;
