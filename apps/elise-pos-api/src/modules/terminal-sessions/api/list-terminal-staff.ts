import { Hono } from "hono";

import { runEffect } from "#/lib/effect-runner";
import { listSignInStaffSvc } from "#/modules/terminal-sessions/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/staff", async (c) => {
  const data = await runEffect(listSignInStaffSvc(c.get("tx"), c.get("terminal")));
  return c.json({ data, error: null });
});

export default app;
