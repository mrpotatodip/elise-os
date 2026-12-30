import { Hono } from "hono";

import { runEffect } from "#/lib/effect-runner";
import { getMeSvc } from "#/modules/me/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/", async (c) => {
  const data = await runEffect(getMeSvc(c.get("deps"), c.get("session")));
  return c.json({ data, error: null });
});

export default app;
