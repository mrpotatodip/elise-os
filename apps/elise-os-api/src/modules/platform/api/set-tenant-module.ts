import { Hono } from "hono";
import { SetTenantModuleBodySchema, TenantModuleParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { setTenantModuleSvc } from "#/modules/platform/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.put(
  "/tenants/:tenantId/modules/:module",
  zValidator("param", TenantModuleParamSchema),
  zValidator("json", SetTenantModuleBodySchema),
  async (c) => {
    const data = await runEffect(
      setTenantModuleSvc(c.get("deps"), c.get("session"), c.req.valid("param"), c.req.valid("json")),
    );
    return c.json({ data, error: null });
  },
);

export default app;
