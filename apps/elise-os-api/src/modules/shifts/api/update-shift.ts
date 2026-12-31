import { Hono } from "hono";
import { CloseShiftBodySchema, ShiftParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { closeShiftSvc } from "#/modules/shifts/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.patch(
  "/shifts/:shiftId",
  zValidator("param", ShiftParamSchema),
  zValidator("json", CloseShiftBodySchema),
  async (c) => {
    const { shiftId } = c.req.valid("param");
    const body = c.req.valid("json");
    const data = await runEffect(
      closeShiftSvc(c.get("deps"), c.get("tx"), c.get("terminal"), c.get("staff"), shiftId, body),
    );
    return c.json({ data, error: null });
  },
);

export default app;
