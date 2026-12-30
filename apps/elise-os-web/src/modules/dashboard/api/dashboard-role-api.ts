import {
  CreatePermissionRoleBodySchema,
  PermissionRoleListSchema,
  PermissionRoleSchema,
  UpdatePermissionRoleBodySchema,
  type CreatePermissionRoleBody,
  type UpdatePermissionRoleBody,
} from "@repo/contracts";

import { apiClient } from "#/lib/api-client";

const json = (method: string, body: string): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body,
});

export const dashboardRoleApi = (send: typeof fetch) => {
  const api = apiClient(send);
  return {
    list: () => api(PermissionRoleListSchema, "/permission-roles"),
    add: (body: CreatePermissionRoleBody) =>
      api(
        PermissionRoleSchema,
        "/permission-roles",
        json("POST", JSON.stringify(CreatePermissionRoleBodySchema.parse(body))),
      ),
    update: (roleId: string, body: UpdatePermissionRoleBody) =>
      api(
        PermissionRoleSchema,
        `/permission-roles/${encodeURIComponent(roleId)}`,
        json("PATCH", JSON.stringify(UpdatePermissionRoleBodySchema.parse(body))),
      ),
  };
};
