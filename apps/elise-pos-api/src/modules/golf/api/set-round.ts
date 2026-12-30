import { Hono } from "hono";
import { PassportParamSchema, SetRoundBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { setRoundSvc } from "#/modules/golf/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.put(
  "/golf/passports/:orderId/round",
  zValidator("param", PassportParamSchema),
  zValidator("json", SetRoundBodySchema),
  async (c) => {
    const { orderId } = c.req.valid("param");
    const body = c.req.valid("json");
    const data = await runEffect(
      setRoundSvc(c.get("deps"), c.get("tx"), { terminal: c.get("terminal"), staff: c.get("staff"), orderId, body }),
    );
    return c.json({ data, error: null });
  },
);

export default app;
