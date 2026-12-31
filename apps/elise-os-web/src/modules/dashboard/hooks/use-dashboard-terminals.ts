import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { CreateTerminalBody } from "@repo/contracts";

import { useDashboardApi } from "./use-dashboard-api.ts";
import { dashboardKeys, useDashboardMe } from "./use-dashboard.ts";

export const dashboardTerminalKeys = {
  list: (tenantId: string, storeId: string) => [...dashboardKeys.all, "terminals", tenantId, storeId] as const,
};

export function useDashboardTerminals(storeId: string) {
  const api = useDashboardApi();
  const tenantId = useDashboardMe().data?.tenantId ?? "";
  return useQuery({
    queryKey: dashboardTerminalKeys.list(tenantId, storeId),
    queryFn: () => api.terminals.list(storeId),
  });
}

export function useDashboardTerminalActions(storeId: string) {
  const api = useDashboardApi();
  const tenantId = useDashboardMe().data?.tenantId ?? "";
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: dashboardTerminalKeys.list(tenantId, storeId) });

  const addTerminal = useMutation({
    meta: { silent: true },
    mutationFn: (body: CreateTerminalBody) => api.terminals.add(body),
    gcTime: 0,
    onSuccess,
  });
  const revokeTerminal = useMutation({
    meta: { silent: true },
    mutationFn: (terminalId: string) => api.terminals.revoke(terminalId),
    onSuccess,
  });
  return { addTerminal, revokeTerminal };
}
