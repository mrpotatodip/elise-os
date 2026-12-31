import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { SetTenantModuleBody } from "@repo/contracts";

import type { DashboardApi } from "../api/dashboard-api.ts";
import { useDashboardApi } from "./use-dashboard-api.ts";
import { dashboardKeys } from "./use-dashboard.ts";

export const dashboardTenantModuleKeys = {
  list: () => [...dashboardKeys.all, "tenant-modules"] as const,
};

export const dashboardTenantModuleQueries = {
  list: (api: DashboardApi) =>
    queryOptions({ queryKey: dashboardTenantModuleKeys.list(), queryFn: api.tenantModules.list }),
};

export const useDashboardTenantModules = () => useQuery(dashboardTenantModuleQueries.list(useDashboardApi()));

export function useDashboardTenantModuleActions() {
  const api = useDashboardApi();
  const queryClient = useQueryClient();
  // -----
  // The switched tenant may be the picked one, which decides what the dashboard
  // shows.
  // -----
  const onSuccess = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: dashboardTenantModuleKeys.list() }),
      queryClient.invalidateQueries({ queryKey: dashboardKeys.me() }),
    ]);
  const setModule = useMutation({
    mutationFn: (change: { tenantId: string; module: string; body: SetTenantModuleBody }) =>
      api.tenantModules.set(change.tenantId, change.module, change.body),
    onSuccess,
  });
  return { setModule };
}
