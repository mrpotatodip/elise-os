import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { SyncActionQuery } from "@repo/contracts";

import type { DashboardApi } from "../api/dashboard-api.ts";
import { useDashboardApi } from "./use-dashboard-api.ts";
import { dashboardKeys, useDashboardTenantId } from "./use-dashboard.ts";

export const dashboardSyncActionKeys = {
  store: (tenantId: string, storeId: string) => [...dashboardKeys.all, "sync-actions", tenantId, storeId] as const,
  list: (tenantId: string, storeId: string, status: SyncActionQuery["status"]) =>
    [...dashboardSyncActionKeys.store(tenantId, storeId), status] as const,
};

export const dashboardSyncActionQueries = {
  list: (api: DashboardApi, tenantId: string, storeId: string, status: SyncActionQuery["status"]) =>
    queryOptions({
      queryKey: dashboardSyncActionKeys.list(tenantId, storeId, status),
      queryFn: () => api.syncActions.actions(storeId, status),
    }),
};

export const useDashboardSyncActions = (storeId: string, status: SyncActionQuery["status"]) =>
  useQuery(dashboardSyncActionQueries.list(useDashboardApi(), useDashboardTenantId(), storeId, status));

export function useDashboardResolveSyncAction(storeId: string) {
  const api = useDashboardApi();
  const tenantId = useDashboardTenantId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (change: { commandId: string; note: string }) => api.syncActions.resolve(change.commandId, change.note),
    onSettled: () => queryClient.invalidateQueries({ queryKey: dashboardSyncActionKeys.store(tenantId, storeId) }),
  });
}
