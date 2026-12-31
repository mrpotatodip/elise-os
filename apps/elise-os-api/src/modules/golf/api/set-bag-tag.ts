import { Hono } from "hono";
import { PassportParamSchema, SetBagTagBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { setBagTagSvc } from "#/modules/golf/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.put(
  "/golf/passports/:orderId/bag-tag",
  zValidator("param", PassportParamSchema),
  zValidator("json", SetBagTagBodySchema),
  async (c) => {
    const { orderId } = c.req.valid("param");
    const data = await runEffect(setBagTagSvc(c.get("tx"), c.get("terminal"), orderId, c.req.valid("json")));
    return c.json({ data, error: null });
  },
);

export default app;
