import { Hono } from "hono";
import { CreateCustomerGroupBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { zValidator } from "#/lib/zod-validator";
import { createCustomerGroupSvc } from "#/modules/customer-groups/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post("/", requirePermission("customer.manage"), zValidator("json", CreateCustomerGroupBodySchema), async (c) => {
  const { newId } = c.get("deps");
  const data = await runEffect(createCustomerGroupSvc(c.get("tx"), c.get("staff"), newId, c.req.valid("json")));
  return c.json({ data, error: null }, 201);
});

export default app;
