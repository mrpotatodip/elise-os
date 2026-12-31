import { Hono } from "hono";
import { QuoteQuerySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { getQuoteSvc } from "#/modules/prices/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/quote", zValidator("query", QuoteQuerySchema), async (c) => {
  const data = await runEffect(getQuoteSvc(c.get("tx"), c.get("staff"), c.req.valid("query")));
  return c.json({ data, error: null });
});

export default app;
