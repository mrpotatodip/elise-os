import { Hono } from "hono";
import { PartyParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { getPartySvc } from "#/modules/parties/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/:partyId", zValidator("param", PartyParamSchema), async (c) => {
  const { partyId } = c.req.valid("param");
  const data = await runEffect(getPartySvc(c.get("tx"), c.get("staff"), partyId));
  return c.json({ data, error: null });
});

export default app;
