import { Hono } from "hono";
import { PermissionRoleParamSchema, UpdatePermissionRoleBodySchema } from "@repo/contracts";

import { runEffect } from "#/lib/effect-runner";
import { zValidator } from "#/lib/zod-validator";
import { updatePermissionRoleSvc } from "#/modules/permission-roles/handlers";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();

app.patch(
  "/:roleId",
  zValidator("param", PermissionRoleParamSchema),
  zValidator("json", UpdatePermissionRoleBodySchema),
  async (c) => {
    const { roleId } = c.req.valid("param");
    const data = await runEffect(updatePermissionRoleSvc(c.get("tx"), c.get("staff"), roleId, c.req.valid("json")));
    return c.json({ data, error: null });
  },
);

export default app;
