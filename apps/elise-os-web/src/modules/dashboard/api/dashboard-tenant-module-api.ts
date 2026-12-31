import {
  AcknowledgedSchema,
  SetTenantModuleBodySchema,
  TenantModulesListSchema,
  type SetTenantModuleBody,
} from "@repo/contracts";

import { apiClient, json } from "#/lib/api-client";

export const dashboardTenantModuleApi = (send: typeof fetch) => {
  const api = apiClient(send);
  return {
    list: () => api(TenantModulesListSchema, "/platform/tenants"),
    set: (tenantId: string, module: string, body: SetTenantModuleBody) =>
      api(
        AcknowledgedSchema,
        `/platform/tenants/${encodeURIComponent(tenantId)}/modules/${encodeURIComponent(module)}`,
        json("PUT", JSON.stringify(SetTenantModuleBodySchema.parse(body))),
      ),
  };
};
