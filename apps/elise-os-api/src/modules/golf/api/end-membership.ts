import { Hono } from "hono";
import { MembershipParamSchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { zValidator } from "#/lib/zod-validator";
import { endMembershipSvc } from "#/modules/golf/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post(
  "/memberships/:membershipId/end",
  requirePermission("membership.manage"),
  zValidator("param", MembershipParamSchema),
  async (c) => {
    const { membershipId } = c.req.valid("param");
    const data = await runEffect(endMembershipSvc(c.get("tx"), c.get("staff"), membershipId));
    return c.json({ data, error: null });
  },
);

export default app;
