import { Hono } from "hono";
import { CreateChannelBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { zValidator } from "#/lib/zod-validator";
import { createChannelSvc } from "#/modules/prices/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post("/channels", requirePermission("price.manage"), zValidator("json", CreateChannelBodySchema), async (c) => {
  const svc = createChannelSvc(c.get("tx"), c.get("staff"), c.get("deps").newId, c.req.valid("json"));
  return c.json({ data: await runEffect(svc), error: null }, 201);
});

export default app;
