import { Hono } from "hono";
import { CreateImportBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { zValidator } from "#/lib/zod-validator";
import { createImportSvc } from "#/modules/imports/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post(
  "/imports",
  requirePermission("catalogue.manage"),
  requirePermission("price.manage"),
  zValidator("json", CreateImportBodySchema),
  async (c) => {
    const data = await runEffect(createImportSvc(c.get("deps"), c.get("tx"), c.get("staff"), c.req.valid("json")));
    return c.json({ data, error: null });
  },
);

export default app;
