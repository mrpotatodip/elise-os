import { Hono } from "hono";
import { CreateOutletBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { createOutletSvc } from "#/modules/golf/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post("/outlets", zValidator("json", CreateOutletBodySchema), async (c) => {
  const body = c.req.valid("json");
  const data = await runEffect(createOutletSvc(c.get("tx"), c.get("staff"), body));
  return c.json({ data, error: null }, 201);
});

export default app;
