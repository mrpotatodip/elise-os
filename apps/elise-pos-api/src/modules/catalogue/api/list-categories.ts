import { Hono } from "hono";

import { runEffect } from "#/lib/effect-runner";
import { listCategoriesSvc } from "#/modules/catalogue/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/categories", async (c) => {
  const data = await runEffect(listCategoriesSvc(c.get("tx"), c.get("staff")));
  return c.json({ data, error: null });
});

export default app;
