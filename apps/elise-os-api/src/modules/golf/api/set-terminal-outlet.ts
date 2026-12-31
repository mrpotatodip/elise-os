import { Hono } from "hono";
import { SetTerminalOutletBodySchema, TerminalParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { zValidator } from "#/lib/zod-validator";
import { setTerminalOutletSvc } from "#/modules/golf/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.put(
  "/outlets/terminals/:terminalId",
  requirePermission("terminal.manage"),
  zValidator("param", TerminalParamSchema),
  zValidator("json", SetTerminalOutletBodySchema),
  async (c) => {
    const { terminalId } = c.req.valid("param");
    const body = c.req.valid("json");
    const data = await runEffect(setTerminalOutletSvc(c.get("tx"), c.get("staff"), terminalId, body));
    return c.json({ data, error: null });
  },
);

export default app;
