import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { ChangeStaffBody, CreateStaffBody } from "@repo/contracts";

import { useDashboardApi } from "./use-dashboard-api.ts";
import { dashboardStaffKeys, useDashboardTenantId } from "./use-dashboard-staff.ts";
import { dashboardKeys } from "./use-dashboard.ts";

export function useDashboardStaffActions() {
  const api = useDashboardApi();
  const queryClient = useQueryClient();
  const tenantId = useDashboardTenantId();
  // -----
  // A manager may change their own role, which changes what they may open.
  // -----
  const onSuccess = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: dashboardStaffKeys.staff(tenantId) }),
      queryClient.invalidateQueries({ queryKey: dashboardKeys.me() }),
    ]);

  return {
    addStaff: useMutation({ mutationFn: (body: CreateStaffBody) => api.addStaff(body), onSuccess }),
    changeStaff: useMutation({
      mutationFn: ({ staffId, body }: { staffId: string; body: ChangeStaffBody }) => api.changeStaff(staffId, body),
      onSuccess,
    }),
    endStaff: useMutation({ mutationFn: (staffId: string) => api.endStaff(staffId), onSuccess }),
    setStaffPin: useMutation({
      mutationFn: ({ staffId, pin }: { staffId: string; pin: string }) => api.setStaffPin(staffId, pin),
      onSuccess,
    }),
    unlockStaffPin: useMutation({ mutationFn: (staffId: string) => api.unlockStaffPin(staffId), onSuccess }),
  };
}
