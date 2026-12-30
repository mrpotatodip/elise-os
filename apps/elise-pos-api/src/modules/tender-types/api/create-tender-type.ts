import { Hono } from "hono";
import { CreateTenderTypeBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { zValidator } from "#/lib/zod-validator";
import { createTenderTypeSvc } from "#/modules/tender-types/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post(
  "/tender-types",
  requirePermission("tender.manage"),
  zValidator("json", CreateTenderTypeBodySchema),
  async (c) => {
    const svc = createTenderTypeSvc(c.get("tx"), c.get("staff").tenantId, c.get("deps").newId, c.req.valid("json"));
    return c.json({ data: await runEffect(svc), error: null }, 201);
  },
);

export default app;
