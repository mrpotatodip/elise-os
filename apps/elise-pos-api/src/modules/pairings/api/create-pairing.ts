import { Hono } from "hono";
import { PairTerminalBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { pairTerminalSvc } from "#/modules/pairings/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post("/", zValidator("json", PairTerminalBodySchema), async (c) => {
  const data = await runEffect(pairTerminalSvc(c.get("deps"), c.req.valid("json")));
  return c.json({ data, error: null }, 201);
});

export default app;
