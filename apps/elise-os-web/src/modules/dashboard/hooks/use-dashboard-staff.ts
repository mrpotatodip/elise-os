import { queryOptions, useQuery } from "@tanstack/react-query";

import type { DashboardApi } from "../api/dashboard-api.ts";
import { useDashboardApi } from "./use-dashboard-api.ts";
import { dashboardKeys, useDashboardTenantId } from "./use-dashboard.ts";

export const dashboardStaffKeys = {
  staff: (tenantId: string) => [...dashboardKeys.all, "staff", tenantId] as const,
};

export const dashboardStaffQueries = {
  staff: (api: DashboardApi, tenantId: string) =>
    queryOptions({ queryKey: dashboardStaffKeys.staff(tenantId), queryFn: api.staff.list }),
};

export const useDashboardStaffList = () => {
  const tenantId = useDashboardTenantId();
  return useQuery(dashboardStaffQueries.staff(useDashboardApi(), tenantId));
};
