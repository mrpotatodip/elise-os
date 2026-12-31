import { Hono } from "hono";

import { runEffect } from "#/lib/effect-runner";
import { getTerminalCopySvc } from "#/modules/terminal-copy/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/copy", async (c) => {
  const data = await runEffect(getTerminalCopySvc(c.get("deps").modules, c.get("tx"), c.get("terminal")));
  return c.json({ data, error: null });
});

export default app;
