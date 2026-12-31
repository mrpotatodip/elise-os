import { Hono } from "hono";
import { OfferModifierGroupBodySchema, ProductModifierGroupParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { zValidator } from "#/lib/zod-validator";
import { offerModifierGroupSvc } from "#/modules/catalogue/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.put(
  "/products/:productId/modifier-groups/:groupId",
  requirePermission("catalogue.manage"),
  zValidator("param", ProductModifierGroupParamSchema),
  zValidator("json", OfferModifierGroupBodySchema),
  async (c) => {
    const { productId, groupId } = c.req.valid("param");
    const offer = { ...c.req.valid("json"), productId, modifierGroupId: groupId };
    const data = await runEffect(offerModifierGroupSvc(c.get("tx"), c.get("staff"), offer));
    return c.json({ data, error: null });
  },
);

export default app;
