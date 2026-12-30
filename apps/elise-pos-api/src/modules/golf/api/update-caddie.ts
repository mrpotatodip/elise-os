import { Hono } from "hono";
import { CaddieParamSchema, UpdateCaddieBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { zValidator } from "#/lib/zod-validator";
import { updateCaddieSvc } from "#/modules/golf/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.patch(
  "/caddies/:caddieId",
  requirePermission("caddie.manage"),
  zValidator("param", CaddieParamSchema),
  zValidator("json", UpdateCaddieBodySchema),
  async (c) => {
    const { caddieId } = c.req.valid("param");
    const data = await runEffect(updateCaddieSvc(c.get("tx"), c.get("staff"), caddieId, c.req.valid("json")));
    return c.json({ data, error: null });
  },
);

export default app;
