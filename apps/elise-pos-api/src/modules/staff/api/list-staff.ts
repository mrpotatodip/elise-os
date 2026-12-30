import { Hono } from "hono";

import { runEffect } from "#/lib/effect-runner";
import { listStaffSvc } from "#/modules/staff/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/", async (c) => {
  const data = await runEffect(listStaffSvc(c.get("tx"), c.get("staff")));
  return c.json({ data, error: null });
});

export default app;
