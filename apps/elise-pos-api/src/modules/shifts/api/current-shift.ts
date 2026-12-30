import { Hono } from "hono";

import { runEffect } from "#/lib/effect-runner";
import { currentShiftSvc } from "#/modules/shifts/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/shifts/current", async (c) => {
  const data = await runEffect(currentShiftSvc(c.get("tx"), c.get("terminal")));
  return c.json({ data, error: null });
});

export default app;
