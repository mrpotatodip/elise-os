import { Hono } from "hono";
import { PartyParamSchema, SetCustomerBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { zValidator } from "#/lib/zod-validator";
import { setCustomerSvc } from "#/modules/parties/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.put(
  "/:partyId/customer",
  requirePermission("customer.manage"),
  zValidator("param", PartyParamSchema),
  zValidator("json", SetCustomerBodySchema),
  async (c) => {
    const { partyId } = c.req.valid("param");
    const { customerGroupId } = c.req.valid("json");
    const data = await runEffect(setCustomerSvc(c.get("tx"), c.get("staff"), partyId, customerGroupId));
    return c.json({ data, error: null });
  },
);

export default app;
