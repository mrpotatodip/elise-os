import { queryOptions, useQuery } from "@tanstack/react-query";

import type { DashboardApi } from "../api/dashboard-api.ts";
import { useDashboardApi } from "./use-dashboard-api.ts";
import { dashboardKeys, useDashboardMe } from "./use-dashboard.ts";

export const dashboardSummaryQueries = {
  day: (api: DashboardApi, tenantId: string, storeId: string, date: string) =>
    queryOptions({
      queryKey: [...dashboardKeys.all, "daily-summary", tenantId, storeId, date] as const,
      queryFn: () => api.dailySummary(storeId, date),
    }),
};

export const useDashboardDailySummary = (storeId: string, date: string) =>
  useQuery(dashboardSummaryQueries.day(useDashboardApi(), useDashboardMe().data?.tenantId ?? "", storeId, date));
