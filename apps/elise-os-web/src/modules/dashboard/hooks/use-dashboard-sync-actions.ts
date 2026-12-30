import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { SyncActionQuery } from "@repo/contracts";

import type { DashboardApi } from "../api/dashboard-api.ts";
import { useDashboardApi } from "./use-dashboard-api.ts";
import { dashboardKeys, useDashboardMe } from "./use-dashboard.ts";

const storeKey = (tenantId: string, storeId: string) =>
  [...dashboardKeys.all, "sync-actions", tenantId, storeId] as const;

export const dashboardSyncActionQueries = {
  list: (api: DashboardApi, tenantId: string, storeId: string, status: SyncActionQuery["status"]) =>
    queryOptions({
      queryKey: [...storeKey(tenantId, storeId), status] as const,
      queryFn: () => api.syncActions.actions(storeId, status),
    }),
};

const useTenantId = () => useDashboardMe().data?.tenantId ?? "";

export const useDashboardSyncActions = (storeId: string, status: SyncActionQuery["status"]) =>
  useQuery(dashboardSyncActionQueries.list(useDashboardApi(), useTenantId(), storeId, status));

export function useDashboardResolveSyncAction(storeId: string) {
  const api = useDashboardApi();
  const tenantId = useTenantId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (change: { commandId: string; note: string }) => api.syncActions.resolve(change.commandId, change.note),
    onSettled: () => queryClient.invalidateQueries({ queryKey: storeKey(tenantId, storeId) }),
  });
}
