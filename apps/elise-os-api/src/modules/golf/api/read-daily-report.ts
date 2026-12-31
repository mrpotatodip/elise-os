import { Hono } from "hono";
import { GolfReportQuerySchema, GolfReportStoreParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { zValidator } from "#/lib/zod-validator";
import { readGolfDailyReportSvc } from "#/modules/golf/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get(
  "/stores/:storeId/daily-report",
  requirePermission("report.view"),
  zValidator("param", GolfReportStoreParamSchema),
  zValidator("query", GolfReportQuerySchema),
  async (c) => {
    const { storeId } = c.req.valid("param");
    const { date } = c.req.valid("query");
    const data = await runEffect(readGolfDailyReportSvc(c.get("tx"), c.get("staff"), { storeId, date }));
    return c.json({ data, error: null });
  },
);

export default app;
