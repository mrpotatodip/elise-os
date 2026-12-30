import { Hono } from "hono";
import { PartyQuerySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { findCustomersSvc } from "#/modules/customers/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/", zValidator("query", PartyQuerySchema), async (c) => {
  const { q = "" } = c.req.valid("query");
  const data = await runEffect(findCustomersSvc(c.get("tx"), c.get("staff"), q));
  return c.json({ data, error: null });
});

export default app;
