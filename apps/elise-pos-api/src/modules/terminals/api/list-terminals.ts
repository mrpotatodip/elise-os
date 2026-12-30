import { Hono } from "hono";
import { TerminalQuerySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { listTerminalsSvc } from "#/modules/terminals/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/", zValidator("query", TerminalQuerySchema), async (c) => {
  const data = await runEffect(listTerminalsSvc(c.get("tx"), c.get("staff"), c.req.valid("query").storeId));
  return c.json({ data, error: null });
});

export default app;
