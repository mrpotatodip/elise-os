import { Hono } from "hono";

import { runEffect } from "#/lib/effect-runner";
import { listPriceListsSvc } from "#/modules/prices/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/price-lists", async (c) => {
  const data = await runEffect(listPriceListsSvc(c.get("tx"), c.get("staff")));
  return c.json({ data, error: null });
});

export default app;
