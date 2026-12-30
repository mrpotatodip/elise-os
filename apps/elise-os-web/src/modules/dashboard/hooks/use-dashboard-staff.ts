import { queryOptions, useQuery } from "@tanstack/react-query";

import type { DashboardApi } from "../api/dashboard-api.ts";
import { useDashboardApi } from "./use-dashboard-api.ts";
import { dashboardKeys, useDashboardMe } from "./use-dashboard.ts";

export const dashboardStaffKeys = {
  staff: (tenantId: string) => [...dashboardKeys.all, "staff", tenantId] as const,
};

export const dashboardStaffQueries = {
  staff: (api: DashboardApi, tenantId: string) =>
    queryOptions({ queryKey: dashboardStaffKeys.staff(tenantId), queryFn: api.staff.list }),
};

// -----
// A screen under the frame always has a picked tenant.
// -----
export const useDashboardTenantId = () => useDashboardMe().data?.tenantId ?? "";

export const useDashboardStaffList = () => {
  const tenantId = useDashboardTenantId();
  return useQuery(dashboardStaffQueries.staff(useDashboardApi(), tenantId));
};
