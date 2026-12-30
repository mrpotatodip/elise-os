import { Hono } from "hono";
import { ResolveSyncActionBodySchema, SyncActionParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { resolveSyncActionSvc } from "#/modules/sync/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.patch(
  "/sync-actions/:commandId",
  zValidator("param", SyncActionParamSchema),
  zValidator("json", ResolveSyncActionBodySchema),
  async (c) => {
    const { commandId } = c.req.valid("param");
    const body = c.req.valid("json");
    const data = await runEffect(resolveSyncActionSvc(c.get("deps"), c.get("tx"), c.get("staff"), commandId, body));
    return c.json({ data, error: null });
  },
);

export default app;
