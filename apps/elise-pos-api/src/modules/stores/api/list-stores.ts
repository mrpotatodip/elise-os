import { Hono } from "hono";

import { runEffect } from "#/lib/effect-runner";
import { listStoresSvc } from "#/modules/stores/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/", async (c) => {
  const data = await runEffect(listStoresSvc(c.get("tx"), c.get("staff")));
  return c.json({ data, error: null });
});

export default app;
