import { Hono } from "hono";

import { runEffect } from "#/lib/effect-runner";
import { currentStaffSessionSvc } from "#/modules/terminal-sessions/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/session", async (c) => {
  const data = await runEffect(currentStaffSessionSvc(c.get("tx"), c.get("terminal"), c.get("staff")));
  return c.json({ data, error: null });
});

export default app;
