import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { SignInBody } from "@repo/contracts";

import { useDashboardApi } from "./use-dashboard-api.ts";
import { dashboardKeys } from "./use-dashboard.ts";

export function useDashboardActions() {
  const api = useDashboardApi();
  const queryClient = useQueryClient();
  const dropTenantData = () =>
    queryClient.removeQueries({
      queryKey: dashboardKeys.all,
      predicate: (query) => query.queryKey[1] !== dashboardKeys.me()[1],
    });
  const readMe = () => queryClient.invalidateQueries({ queryKey: dashboardKeys.me() });

  const meta = { silent: true };
  const signIn = useMutation({ meta, mutationFn: (body: SignInBody) => api.signIn(body), onSuccess: readMe });
  const selectTenant = useMutation({
    meta,
    mutationFn: (tenantId: string) => api.selectTenant(tenantId),
    onSuccess: () => {
      dropTenantData();
      return readMe();
    },
  });
  const signOut = useMutation({
    meta,
    mutationFn: api.signOut,
    onSuccess: () => {
      queryClient.setQueryData(dashboardKeys.me(), null);
      dropTenantData();
    },
  });
  return { signIn, selectTenant, signOut };
}
