import { Hono } from "hono";
import { PassportParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { getPassportSvc } from "#/modules/golf/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/golf/passports/:orderId", zValidator("param", PassportParamSchema), async (c) => {
  const { orderId } = c.req.valid("param");
  const data = await runEffect(getPassportSvc(c.get("tx"), c.get("terminal"), orderId));
  return c.json({ data, error: null });
});

export default app;
