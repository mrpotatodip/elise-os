import { Hono } from "hono";
import { CreateCaddieBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { zValidator } from "#/lib/zod-validator";
import { createCaddieSvc } from "#/modules/golf/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post("/caddies", requirePermission("caddie.manage"), zValidator("json", CreateCaddieBodySchema), async (c) => {
  const { newId } = c.get("deps");
  const data = await runEffect(createCaddieSvc(c.get("tx"), c.get("staff"), newId, c.req.valid("json")));
  return c.json({ data, error: null }, 201);
});

export default app;
