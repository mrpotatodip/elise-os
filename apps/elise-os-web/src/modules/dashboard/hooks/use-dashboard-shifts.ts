import { queryOptions, useQuery } from "@tanstack/react-query";

import type { DashboardApi } from "../api/dashboard-api.ts";
import { useDashboardApi } from "./use-dashboard-api.ts";
import { dashboardKeys, useDashboardTenantId } from "./use-dashboard.ts";

export const dashboardShiftKeys = {
  store: (tenantId: string, storeId: string) => [...dashboardKeys.all, "store", tenantId, storeId] as const,
  list: (tenantId: string, storeId: string, date: string) =>
    [...dashboardKeys.all, "shifts", tenantId, storeId, date] as const,
  detail: (tenantId: string, shiftId: string) => [...dashboardKeys.all, "shift", tenantId, shiftId] as const,
};

export const dashboardShiftQueries = {
  store: (api: DashboardApi, tenantId: string, storeId: string) =>
    queryOptions({ queryKey: dashboardShiftKeys.store(tenantId, storeId), queryFn: () => api.store(storeId) }),
  list: (api: DashboardApi, tenantId: string, storeId: string, date: string) =>
    queryOptions({
      queryKey: dashboardShiftKeys.list(tenantId, storeId, date),
      queryFn: () => api.shifts(storeId, date),
    }),
  detail: (api: DashboardApi, tenantId: string, shiftId: string) =>
    queryOptions({ queryKey: dashboardShiftKeys.detail(tenantId, shiftId), queryFn: () => api.shift(shiftId) }),
};

export const useDashboardStoreDetail = (storeId: string) =>
  useQuery(dashboardShiftQueries.store(useDashboardApi(), useDashboardTenantId(), storeId));

export const useDashboardShiftList = (storeId: string, date: string) =>
  useQuery(dashboardShiftQueries.list(useDashboardApi(), useDashboardTenantId(), storeId, date));

export const useDashboardShift = (shiftId: string) =>
  useQuery(dashboardShiftQueries.detail(useDashboardApi(), useDashboardTenantId(), shiftId));
