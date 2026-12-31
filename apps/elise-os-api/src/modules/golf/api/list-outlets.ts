import { Hono } from "hono";
import { OutletQuerySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { zValidator } from "#/lib/zod-validator";
import { listStoreOutletsSvc } from "#/modules/golf/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/outlets", requirePermission("terminal.manage"), zValidator("query", OutletQuerySchema), async (c) => {
  const { storeId } = c.req.valid("query");
  const data = await runEffect(listStoreOutletsSvc(c.get("tx"), c.get("staff"), storeId));
  return c.json({ data, error: null });
});

export default app;
