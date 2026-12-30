import { Hono } from "hono";

import { runEffect } from "#/lib/effect-runner";
import { listPermissionRolesSvc } from "#/modules/permission-roles/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/", async (c) => {
  const data = await runEffect(listPermissionRolesSvc(c.get("tx"), c.get("staff")));
  return c.json({ data, error: null });
});

export default app;
