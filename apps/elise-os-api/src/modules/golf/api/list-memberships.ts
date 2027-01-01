import { Hono } from "hono";

import { runEffect } from "#/lib/effect-runner";
import { requirePermission } from "#/lib/require-permission";
import { listMembershipsSvc } from "#/modules/golf/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.get("/memberships", requirePermission("membership.manage"), async (c) => {
  const data = await runEffect(listMembershipsSvc(c.get("tx"), c.get("staff")));
  return c.json({ data, error: null });
});

export default app;
