import { Hono } from "hono";

import { runEffect } from "#/lib/effect-runner";
import { listCaddiesSvc } from "#/modules/golf/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/caddies", async (c) => {
  const data = await runEffect(listCaddiesSvc(c.get("tx"), c.get("staff")));
  return c.json({ data, error: null });
});

export default app;
