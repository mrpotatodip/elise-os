import { Hono } from "hono";
import { QuickAddCustomerBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { quickAddCustomerSvc } from "#/modules/customers/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post("/", zValidator("json", QuickAddCustomerBodySchema), async (c) => {
  const data = await runEffect(quickAddCustomerSvc(c.get("tx"), c.get("staff"), c.req.valid("json")));
  return c.json({ data, error: null }, 201);
});

export default app;
