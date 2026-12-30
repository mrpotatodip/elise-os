import { Hono } from "hono";

import { runEffect } from "#/lib/effect-runner";
import { listTenderTypesSvc } from "#/modules/tender-types/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/tender-types", async (c) => {
  const data = await runEffect(listTenderTypesSvc(c.get("tx"), c.get("terminal").tenantId));
  return c.json({ data, error: null });
});

export default app;
