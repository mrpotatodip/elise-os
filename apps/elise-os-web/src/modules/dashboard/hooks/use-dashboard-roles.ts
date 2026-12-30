import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { CreatePermissionRoleBody } from "@repo/contracts";

import { useDashboardApi } from "./use-dashboard-api.ts";
import { dashboardKeys, useDashboardMe } from "./use-dashboard.ts";

export const dashboardRoleKeys = {
  list: (tenantId: string) => [...dashboardKeys.all, "roles", tenantId] as const,
};

export function useDashboardRoles() {
  const api = useDashboardApi();
  const tenantId = useDashboardMe().data?.tenantId ?? "";
  return useQuery({ queryKey: dashboardRoleKeys.list(tenantId), queryFn: api.roles.list });
}

export function useDashboardRoleActions() {
  const api = useDashboardApi();
  const tenantId = useDashboardMe().data?.tenantId ?? "";
  const queryClient = useQueryClient();
  // -----
  // The changed role may be the signed-in staff member's own, which decides what
  // the dashboard shows.
  // -----
  const onSuccess = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: dashboardRoleKeys.list(tenantId) }),
      queryClient.invalidateQueries({ queryKey: dashboardKeys.me() }),
    ]);

  const addRole = useMutation({ mutationFn: (body: CreatePermissionRoleBody) => api.roles.add(body), onSuccess });
  const updateRole = useMutation({
    mutationFn: (change: { roleId: string; body: CreatePermissionRoleBody }) =>
      api.roles.update(change.roleId, change.body),
    onSuccess,
  });
  return { addRole, updateRole };
}
