import { Hono } from "hono";
import { DailySummaryQuerySchema, DailySummaryStoreParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { zValidator } from "#/lib/zod-validator";
import { readDailySummarySvc } from "#/modules/daily-summary/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get(
  "/stores/:storeId/daily-summary",
  requirePermission("report.view"),
  zValidator("param", DailySummaryStoreParamSchema),
  zValidator("query", DailySummaryQuerySchema),
  async (c) => {
    const { storeId } = c.req.valid("param");
    const { date } = c.req.valid("query");
    const data = await runEffect(readDailySummarySvc(c.get("tx"), c.get("staff"), storeId, date));
    return c.json({ data, error: null });
  },
);

export default app;
