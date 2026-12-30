import { Hono } from "hono";

import { runEffect } from "#/lib/effect-runner";
import { listSkuChargeTypesSvc } from "#/modules/golf/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/skus", async (c) => {
  const data = await runEffect(listSkuChargeTypesSvc(c.get("tx"), c.get("staff")));
  return c.json({ data, error: null });
});

export default app;
