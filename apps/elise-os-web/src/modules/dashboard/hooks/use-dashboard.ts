import { queryOptions, useQuery } from "@tanstack/react-query";

import type { DashboardApi } from "../api/dashboard-api.ts";
import { useDashboardApi } from "./use-dashboard-api.ts";

export const dashboardKeys = {
  all: ["dashboard"] as const,
  me: () => [...dashboardKeys.all, "me"] as const,
  stores: (tenantId: string) => [...dashboardKeys.all, "stores", tenantId] as const,
};

export const dashboardQueries = {
  me: (api: DashboardApi) => queryOptions({ queryKey: dashboardKeys.me(), queryFn: api.me }),
  stores: (api: DashboardApi, tenantId: string) =>
    queryOptions({ queryKey: dashboardKeys.stores(tenantId), queryFn: api.stores }),
};

export const useDashboardMe = () => useQuery(dashboardQueries.me(useDashboardApi()));

export const useDashboardStores = (tenantId: string) => useQuery(dashboardQueries.stores(useDashboardApi(), tenantId));

// -----
// A screen under the frame always has a picked tenant.
// -----
export const useDashboardTenantId = () => useDashboardMe().data?.tenantId ?? "";

export const useDashboardMay = (permission: string) =>
  useDashboardMe().data?.permissions?.includes(permission) === true;
