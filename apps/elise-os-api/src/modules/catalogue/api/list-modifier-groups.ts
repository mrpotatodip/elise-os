import { Hono } from "hono";

import { runEffect } from "#/lib/effect-runner";
import { listModifierGroupsSvc } from "#/modules/catalogue/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/modifier-groups", async (c) => {
  const data = await runEffect(listModifierGroupsSvc(c.get("tx"), c.get("staff")));
  return c.json({ data, error: null });
});

export default app;
