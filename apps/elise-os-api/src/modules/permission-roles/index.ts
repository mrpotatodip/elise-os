import { Hono } from "hono";

import {
  createPermissionRoleAPI,
  listPermissionRolesAPI,
  updatePermissionRoleAPI,
} from "#/modules/permission-roles/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", listPermissionRolesAPI);
app.route("/", createPermissionRoleAPI);
app.route("/", updatePermissionRoleAPI);

export default app;
