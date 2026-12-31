import { Hono } from "hono";
import { SelectTenantBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { selectTenantSvc } from "#/modules/me/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.put("/tenant", zValidator("json", SelectTenantBodySchema), async (c) => {
  const { tenantId } = c.req.valid("json");
  const data = await runEffect(selectTenantSvc(c.get("deps"), c.get("session"), tenantId));
  return c.json({ data, error: null });
});

export default app;
