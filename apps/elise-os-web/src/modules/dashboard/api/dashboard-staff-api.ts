import {
  AcknowledgedSchema,
  ChangeStaffBodySchema,
  CreateStaffBodySchema,
  EndStaffBodySchema,
  PermissionRoleListSchema,
  SetStaffPinBodySchema,
  StaffListItemSchema,
  StaffSchema,
  type ChangeStaffBody,
  type CreateStaffBody,
} from "@repo/contracts";

import { apiClient } from "#/lib/api-client";

const json = (method: string, body: string): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body,
});

export const dashboardStaffApi = (send: typeof fetch) => {
  const api = apiClient(send);
  return {
    staff: () => api(StaffListItemSchema.array(), "/staff"),
    permissionRoles: () => api(PermissionRoleListSchema, "/permission-roles"),
    addStaff: (body: CreateStaffBody) =>
      api(StaffSchema, "/staff", json("POST", JSON.stringify(CreateStaffBodySchema.parse(body)))),
    changeStaff: (staffId: string, body: ChangeStaffBody) =>
      api(StaffSchema, `/staff/${staffId}`, json("PATCH", JSON.stringify(ChangeStaffBodySchema.parse(body)))),
    endStaff: (staffId: string) =>
      api(
        StaffSchema,
        `/staff/${staffId}`,
        json("PATCH", JSON.stringify(EndStaffBodySchema.parse({ status: "ended" }))),
      ),
    setStaffPin: (staffId: string, pin: string) =>
      api(
        AcknowledgedSchema,
        `/staff/${staffId}/pin`,
        json("PUT", JSON.stringify(SetStaffPinBodySchema.parse({ pin }))),
      ),
    unlockStaffPin: (staffId: string) => api(AcknowledgedSchema, `/staff/${staffId}/pin-lock`, { method: "DELETE" }),
  };
};
