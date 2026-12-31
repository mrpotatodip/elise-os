import { Hono } from "hono";
import { HolidayParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { zValidator } from "#/lib/zod-validator";
import { removeHolidaySvc } from "#/modules/stores/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.delete(
  "/:storeId/holidays/:date",
  requirePermission("store.manage"),
  zValidator("param", HolidayParamSchema),
  async (c) => {
    const { storeId, date } = c.req.valid("param");
    const data = await runEffect(removeHolidaySvc(c.get("tx"), c.get("staff"), storeId, date));
    return c.json({ data, error: null });
  },
);

export default app;
