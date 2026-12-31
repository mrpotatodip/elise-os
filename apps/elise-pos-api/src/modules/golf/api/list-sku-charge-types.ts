import { Hono } from "hono";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { listSkuChargeTypesSvc } from "#/modules/golf/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/skus", requirePermission("catalogue.manage"), async (c) => {
  const data = await runEffect(listSkuChargeTypesSvc(c.get("tx"), c.get("staff")));
  return c.json({ data, error: null });
});

export default app;
