import { queryOptions, useQuery } from "@tanstack/react-query";

import type { DashboardApi } from "../api/dashboard-api.ts";
import { useDashboardApi } from "./use-dashboard-api.ts";
import { dashboardKeys, useDashboardTenantId } from "./use-dashboard.ts";

export const dashboardSummaryKeys = {
  day: (tenantId: string, storeId: string, date: string) =>
    [...dashboardKeys.all, "daily-summary", tenantId, storeId, date] as const,
};

export const dashboardSummaryQueries = {
  day: (api: DashboardApi, tenantId: string, storeId: string, date: string) =>
    queryOptions({
      queryKey: dashboardSummaryKeys.day(tenantId, storeId, date),
      queryFn: () => api.dailySummary(storeId, date),
    }),
};

export const useDashboardDailySummary = (storeId: string, date: string) =>
  useQuery(dashboardSummaryQueries.day(useDashboardApi(), useDashboardTenantId(), storeId, date));
