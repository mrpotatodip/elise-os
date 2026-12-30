import { Hono } from "hono";
import { StoreParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { getStoreSvc } from "#/modules/stores/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/:storeId", zValidator("param", StoreParamSchema), async (c) => {
  const { storeId } = c.req.valid("param");
  const data = await runEffect(getStoreSvc(c.get("tx"), c.get("staff"), storeId));
  return c.json({ data, error: null });
});

export default app;
