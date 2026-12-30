import { Hono } from "hono";
import { HolidayParamSchema, SetHolidayBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { zValidator } from "#/lib/zod-validator";
import { setHolidaySvc } from "#/modules/stores/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.put(
  "/:storeId/holidays/:date",
  requirePermission("store.manage"),
  zValidator("param", HolidayParamSchema),
  zValidator("json", SetHolidayBodySchema),
  async (c) => {
    const { storeId, date } = c.req.valid("param");
    const holiday = { date, ...c.req.valid("json") };
    const data = await runEffect(setHolidaySvc(c.get("tx"), c.get("staff"), storeId, holiday));
    return c.json({ data, error: null });
  },
);

export default app;
