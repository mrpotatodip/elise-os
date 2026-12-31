import { Hono } from "hono";
import { AcceptInviteBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { acceptInviteSvc } from "#/modules/invites/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post("/acceptance", zValidator("json", AcceptInviteBodySchema), async (c) => {
  const data = await runEffect(acceptInviteSvc(c.get("deps"), c.req.raw.headers, c.req.valid("json")));
  return c.json({ data, error: null }, 201);
});

export default app;
