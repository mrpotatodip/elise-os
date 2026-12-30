import { Hono } from "hono";

import { runEffect } from "#/lib/effect-runner";
import { listChannelsSvc } from "#/modules/prices/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/channels", async (c) => {
  const data = await runEffect(listChannelsSvc(c.get("tx"), c.get("staff")));
  return c.json({ data, error: null });
});

export default app;
