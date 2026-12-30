import { Hono } from "hono";
import { SyncStoreParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { listSyncActionsSvc } from "#/modules/sync/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/stores/:storeId/sync-actions", zValidator("param", SyncStoreParamSchema), async (c) => {
  const { storeId } = c.req.valid("param");
  const data = await runEffect(listSyncActionsSvc(c.get("tx"), c.get("staff"), storeId));
  return c.json({ data, error: null });
});

export default app;
