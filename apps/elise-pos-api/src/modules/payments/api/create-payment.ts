import { Hono } from "hono";
import { CreatePaymentBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { createPaymentSvc } from "#/modules/payments/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post("/payments", zValidator("json", CreatePaymentBodySchema), async (c) => {
  const body = c.req.valid("json");
  const data = await runEffect(createPaymentSvc(c.get("deps"), c.get("tx"), c.get("terminal"), c.get("staff"), body));
  return c.json({ data, error: null }, 201);
});

export default app;
