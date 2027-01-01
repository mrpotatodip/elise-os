import { Hono } from "hono";
import { ReleaseBagBodySchema } from "@repo/contracts";
import { z } from "zod";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { releaseBagSvc } from "#/modules/golf/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
const BagDropParamSchema = z.object({ bagDropId: z.uuid() });

app.post(
  "/golf/bags/:bagDropId/release",
  zValidator("param", BagDropParamSchema),
  zValidator("json", ReleaseBagBodySchema),
  async (c) => {
    const [deps, tx, terminal, staff] = [c.get("deps"), c.get("tx"), c.get("terminal"), c.get("staff")];
    const { bagDropId } = c.req.valid("param");
    const data = await runEffect(releaseBagSvc(deps, tx, terminal, staff, bagDropId, c.req.valid("json")));
    return c.json({ data, error: null }, 200);
  },
);

export default app;
