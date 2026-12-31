import { Hono } from "hono";
import { PartyListQuerySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { listPartiesSvc } from "#/modules/parties/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/", zValidator("query", PartyListQuerySchema), async (c) => {
  const data = await runEffect(listPartiesSvc(c.get("tx"), c.get("staff"), c.req.valid("query")));
  return c.json({ data, error: null });
});

export default app;
