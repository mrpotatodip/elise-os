import { Hono } from "hono";
import { ModifierGroupParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { getModifierGroupSvc } from "#/modules/catalogue/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/modifier-groups/:groupId", zValidator("param", ModifierGroupParamSchema), async (c) => {
  const { groupId } = c.req.valid("param");
  const data = await runEffect(getModifierGroupSvc(c.get("tx"), c.get("staff"), groupId));
  return c.json({ data, error: null });
});

export default app;
