import { Hono } from "hono";
import { CreatePermissionRoleBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { createPermissionRoleSvc } from "#/modules/permission-roles/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.post("/", zValidator("json", CreatePermissionRoleBodySchema), async (c) => {
  const body = c.req.valid("json");
  const data = await runEffect(createPermissionRoleSvc(c.get("deps"), c.get("tx"), c.get("staff"), body));
  return c.json({ data, error: null }, 201);
});

export default app;
