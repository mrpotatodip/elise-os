import type { StaffListItem } from "@repo/contracts";

import { useDashboardStaffActions } from "../hooks/use-dashboard-staff-actions.ts";
import { DashboardConfirmDialog } from "./dashboard-confirm-dialog.tsx";

export type DashboardStaffEndProps = {
  readonly staff: StaffListItem;
  readonly onClose: () => void;
};

export function DashboardStaffEnd({ staff, onClose }: DashboardStaffEndProps) {
  const { endStaff } = useDashboardStaffActions();
  return (
    <DashboardConfirmDialog
      title={`End ${staff.name}'s staff role?`}
      description="They lose access now and their staff PIN is removed. An ended role cannot be reopened."
      action="End staff role"
      pending={endStaff.isPending}
      error={endStaff.error}
      onConfirm={() => endStaff.mutate(staff.id, { onSuccess: onClose })}
      onClose={onClose}
    />
  );
}
