import { Hono } from "hono";
import { CreateTerminalBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { createTerminalSvc } from "#/modules/terminals/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post("/", zValidator("json", CreateTerminalBodySchema), async (c) => {
  const data = await runEffect(createTerminalSvc(c.get("deps"), c.get("tx"), c.get("staff"), c.req.valid("json")));
  return c.json({ data, error: null }, 201);
});

export default app;
