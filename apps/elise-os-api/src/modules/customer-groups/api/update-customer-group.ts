import { Hono } from "hono";
import { CustomerGroupParamSchema, UpdateCustomerGroupBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { zValidator } from "#/lib/zod-validator";
import { makeDefaultCustomerGroupSvc } from "#/modules/customer-groups/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.patch(
  "/:groupId",
  requirePermission("customer.manage"),
  zValidator("param", CustomerGroupParamSchema),
  zValidator("json", UpdateCustomerGroupBodySchema),
  async (c) => {
    const { groupId } = c.req.valid("param");
    const data = await runEffect(makeDefaultCustomerGroupSvc(c.get("tx"), c.get("staff"), groupId));
    return c.json({ data, error: null });
  },
);

export default app;
