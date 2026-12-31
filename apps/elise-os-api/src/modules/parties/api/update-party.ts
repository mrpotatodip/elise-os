import { Hono } from "hono";
import { PartyParamSchema, UpdatePartyBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { updatePartySvc } from "#/modules/parties/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.patch("/:partyId", zValidator("param", PartyParamSchema), zValidator("json", UpdatePartyBodySchema), async (c) => {
  const { partyId } = c.req.valid("param");
  const data = await runEffect(updatePartySvc(c.get("tx"), c.get("staff"), partyId, c.req.valid("json")));
  return c.json({ data, error: null });
});

export default app;
