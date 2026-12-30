import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { CreateTenderTypeBody, Holiday } from "@repo/contracts";

import type { DashboardApi } from "../api/dashboard-api.ts";
import { useDashboardApi } from "./use-dashboard-api.ts";
import { dashboardShiftQueries } from "./use-dashboard-shifts.ts";
import { dashboardKeys, useDashboardMe } from "./use-dashboard.ts";

export const dashboardTenderTypeQueries = {
  list: (api: DashboardApi, tenantId: string) =>
    queryOptions({
      queryKey: [...dashboardKeys.all, "tender-types", tenantId] as const,
      queryFn: api.storeSettings.tenderTypes,
    }),
};

const useTenantId = () => useDashboardMe().data?.tenantId ?? "";

export const useDashboardTenderTypes = () =>
  useQuery(dashboardTenderTypeQueries.list(useDashboardApi(), useTenantId()));

export function useDashboardStoreSettingsActions() {
  const api = useDashboardApi();
  const tenantId = useTenantId();
  const queryClient = useQueryClient();
  const readStore = (storeId: string) =>
    queryClient.invalidateQueries({ queryKey: dashboardShiftQueries.store(api, tenantId, storeId).queryKey });

  const setHoliday = useMutation({
    mutationFn: (change: { storeId: string; holiday: Holiday }) =>
      api.storeSettings.setHoliday(change.storeId, change.holiday),
    onSuccess: (_, { storeId }) => readStore(storeId),
  });
  const removeHoliday = useMutation({
    mutationFn: (change: { storeId: string; date: string }) =>
      api.storeSettings.removeHoliday(change.storeId, change.date),
    onSuccess: (_, { storeId }) => readStore(storeId),
  });
  const addTenderType = useMutation({
    mutationFn: (body: CreateTenderTypeBody) => api.storeSettings.addTenderType(body),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: dashboardTenderTypeQueries.list(api, tenantId).queryKey }),
  });
  return { setHoliday, removeHoliday, addTenderType };
}
