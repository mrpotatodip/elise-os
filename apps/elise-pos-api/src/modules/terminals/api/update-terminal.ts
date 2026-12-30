import { Hono } from "hono";
import { TerminalParamSchema, UpdateTerminalBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { revokeTerminalSvc } from "#/modules/terminals/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.patch(
  "/:terminalId",
  zValidator("param", TerminalParamSchema),
  zValidator("json", UpdateTerminalBodySchema),
  async (c) => {
    const { terminalId } = c.req.valid("param");
    const data = await runEffect(revokeTerminalSvc(c.get("deps"), c.get("tx"), c.get("staff"), terminalId));
    return c.json({ data, error: null });
  },
);

export default app;
