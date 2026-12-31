import { Hono } from "hono";

import { runEffect } from "#/lib/effect-runner";
import { listTenantModulesSvc } from "#/modules/platform/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/tenants", async (c) => {
  const data = await runEffect(listTenantModulesSvc(c.get("deps")));
  return c.json({ data, error: null });
});

export default app;
