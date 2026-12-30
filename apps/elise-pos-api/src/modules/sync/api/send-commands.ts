import { Hono } from "hono";
import { SyncBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { sendCommandsSvc } from "#/modules/sync/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post("/sync", zValidator("json", SyncBodySchema), async (c) => {
  const body = c.req.valid("json");
  const data = await runEffect(sendCommandsSvc(c.get("deps"), c.get("tx"), c.get("terminal"), body));
  return c.json({ data, error: null });
});

export default app;
