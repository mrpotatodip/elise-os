import { Hono } from "hono";
import { PartyParamSchema, TaxIdBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { addTaxIdSvc } from "#/modules/parties/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post("/:partyId/tax-ids", zValidator("param", PartyParamSchema), zValidator("json", TaxIdBodySchema), async (c) => {
  const { partyId } = c.req.valid("param");
  const data = await runEffect(addTaxIdSvc(c.get("deps"), c.get("tx"), c.get("staff"), partyId, c.req.valid("json")));
  return c.json({ data, error: null }, 201);
});

export default app;
