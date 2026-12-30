import { queryOptions, useQuery } from "@tanstack/react-query";

import type { DashboardApi } from "../api/dashboard-api.ts";
import { useDashboardApi } from "./use-dashboard-api.ts";
import { dashboardKeys, useDashboardMe } from "./use-dashboard.ts";

export const dashboardShiftQueries = {
  store: (api: DashboardApi, tenantId: string, storeId: string) =>
    queryOptions({
      queryKey: [...dashboardKeys.all, "store", tenantId, storeId] as const,
      queryFn: () => api.store(storeId),
    }),
  list: (api: DashboardApi, tenantId: string, storeId: string, date: string) =>
    queryOptions({
      queryKey: [...dashboardKeys.all, "shifts", tenantId, storeId, date] as const,
      queryFn: () => api.shifts(storeId, date),
    }),
  detail: (api: DashboardApi, tenantId: string, shiftId: string) =>
    queryOptions({
      queryKey: [...dashboardKeys.all, "shift", tenantId, shiftId] as const,
      queryFn: () => api.shift(shiftId),
    }),
};

const useTenantId = () => useDashboardMe().data?.tenantId ?? "";

export const useDashboardStoreDetail = (storeId: string) =>
  useQuery(dashboardShiftQueries.store(useDashboardApi(), useTenantId(), storeId));

export const useDashboardShiftList = (storeId: string, date: string) =>
  useQuery(dashboardShiftQueries.list(useDashboardApi(), useTenantId(), storeId, date));

export const useDashboardShift = (shiftId: string) =>
  useQuery(dashboardShiftQueries.detail(useDashboardApi(), useTenantId(), shiftId));
