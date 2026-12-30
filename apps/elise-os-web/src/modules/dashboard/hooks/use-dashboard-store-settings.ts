import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { CreateTenderTypeBody, Holiday } from "@repo/contracts";

import type { DashboardApi } from "../api/dashboard-api.ts";
import { useDashboardApi } from "./use-dashboard-api.ts";
import { dashboardShiftKeys } from "./use-dashboard-shifts.ts";
import { dashboardKeys, useDashboardTenantId } from "./use-dashboard.ts";

export const dashboardTenderTypeKeys = {
  list: (tenantId: string) => [...dashboardKeys.all, "tender-types", tenantId] as const,
};

export const dashboardTenderTypeQueries = {
  list: (api: DashboardApi, tenantId: string) =>
    queryOptions({ queryKey: dashboardTenderTypeKeys.list(tenantId), queryFn: api.storeSettings.tenderTypes }),
};

export const useDashboardTenderTypes = () =>
  useQuery(dashboardTenderTypeQueries.list(useDashboardApi(), useDashboardTenantId()));

export function useDashboardStoreSettingsActions() {
  const api = useDashboardApi();
  const tenantId = useDashboardTenantId();
  const queryClient = useQueryClient();
  const readStore = (storeId: string) =>
    queryClient.invalidateQueries({ queryKey: dashboardShiftKeys.store(tenantId, storeId) });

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
    onSuccess: () => queryClient.invalidateQueries({ queryKey: dashboardTenderTypeKeys.list(tenantId) }),
  });
  return { setHoliday, removeHoliday, addTenderType };
}
