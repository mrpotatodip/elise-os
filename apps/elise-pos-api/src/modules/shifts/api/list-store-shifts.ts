import { Hono } from "hono";
import { ShiftStoreParamSchema, ShiftsQuerySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { zValidator } from "#/lib/zod-validator";
import { listShiftsSvc } from "#/modules/shifts/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get(
  "/stores/:storeId/shifts",
  requirePermission("report.view"),
  zValidator("param", ShiftStoreParamSchema),
  zValidator("query", ShiftsQuerySchema),
  async (c) => {
    const { storeId } = c.req.valid("param");
    const { date } = c.req.valid("query");
    const data = await runEffect(listShiftsSvc(c.get("tx"), c.get("staff"), storeId, date));
    return c.json({ data, error: null });
  },
);

export default app;
