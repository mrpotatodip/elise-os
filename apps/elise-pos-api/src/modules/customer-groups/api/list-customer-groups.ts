import { Hono } from "hono";

import { runEffect } from "#/lib/effect-runner";
import { listCustomerGroupsSvc } from "#/modules/customer-groups/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/", async (c) => {
  const data = await runEffect(listCustomerGroupsSvc(c.get("tx"), c.get("staff")));
  return c.json({ data, error: null });
});

export default app;
