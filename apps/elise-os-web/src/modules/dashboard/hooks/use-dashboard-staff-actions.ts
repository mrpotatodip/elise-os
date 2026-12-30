import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { ChangeStaffBody, CreateStaffBody } from "@repo/contracts";

import { useDashboardApi } from "./use-dashboard-api.ts";
import { dashboardStaffKeys } from "./use-dashboard-staff.ts";
import { dashboardKeys, useDashboardTenantId } from "./use-dashboard.ts";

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
    addStaff: useMutation({ mutationFn: (body: CreateStaffBody) => api.staff.addStaff(body), onSuccess }),
    changeStaff: useMutation({
      mutationFn: ({ staffId, body }: { staffId: string; body: ChangeStaffBody }) =>
        api.staff.changeStaff(staffId, body),
      onSuccess,
    }),
    endStaff: useMutation({ mutationFn: (staffId: string) => api.staff.endStaff(staffId), onSuccess }),
    setStaffPin: useMutation({
      mutationFn: ({ staffId, pin }: { staffId: string; pin: string }) => api.staff.setStaffPin(staffId, pin),
      onSuccess,
    }),
    unlockStaffPin: useMutation({ mutationFn: (staffId: string) => api.staff.unlockStaffPin(staffId), onSuccess }),
  };
}
