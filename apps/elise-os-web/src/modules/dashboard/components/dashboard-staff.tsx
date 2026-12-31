import { useState } from "react";

import type { StaffListItem } from "@repo/contracts";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";

import { useDashboardStaffActions } from "../hooks/use-dashboard-staff-actions.ts";
import { useDashboardStaffList } from "../hooks/use-dashboard-staff.ts";
import { useDashboardMe, useDashboardStores, useDashboardTenantId } from "../hooks/use-dashboard.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { DashboardEmpty } from "./dashboard-empty.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";
import { DashboardStaffAccess } from "./dashboard-staff-access.tsx";
import { DashboardStaffAdd } from "./dashboard-staff-add.tsx";
import { DashboardStaffEnd } from "./dashboard-staff-end.tsx";
import { DashboardStaffInvite } from "./dashboard-staff-invite.tsx";
import { DashboardStaffPin } from "./dashboard-staff-pin.tsx";
import { DashboardStaffTable, type DashboardStaffTask } from "./dashboard-staff-table.tsx";

type Open = { readonly task: "add" } | { readonly task: DashboardStaffTask; readonly staff: StaffListItem };

export function DashboardStaff() {
  const staff = useDashboardStaffList();
  const stores = useDashboardStores(useDashboardTenantId()).data ?? [];
  const ownName = useDashboardMe().data?.login.name;
  const { unlockStaffPin } = useDashboardStaffActions();
  const [open, setOpen] = useState<Open>();
  const close = () => setOpen(undefined);
  const add = <Button onClick={() => setOpen({ task: "add" })}>Add staff</Button>;

  return (
    <>
      <DashboardPageHeader title="Staff" description="Who works here, what they may do and where.">
        {add}
      </DashboardPageHeader>
      {unlockStaffPin.error === null ? null : (
        <Alert variant="destructive">{dashboardProblem(unlockStaffPin.error)}</Alert>
      )}
      <Card>
        {staff.error !== null && staff.data !== undefined ? (
          <DashboardLoadState error={staff.error} onRetry={() => void staff.refetch()} />
        ) : null}
        {staff.data === undefined ? (
          <DashboardLoadState error={staff.error} onRetry={() => void staff.refetch()} />
        ) : staff.data.length === 0 ? (
          <DashboardEmpty title="No staff yet." hint="Each person who sells needs a role and a staff PIN." />
        ) : (
          <DashboardStaffTable
            staff={staff.data}
            stores={stores}
            ownName={ownName}
            unlocking={unlockStaffPin.isPending}
            onTask={(task, each) => setOpen({ task, staff: each })}
            onUnlock={(staffId) => unlockStaffPin.mutate(staffId)}
          />
        )}
      </Card>
      {open?.task === "add" ? <DashboardStaffAdd stores={stores} onClose={close} /> : null}
      {open?.task === "access" ? <DashboardStaffAccess staff={open.staff} stores={stores} onClose={close} /> : null}
      {open?.task === "pin" ? <DashboardStaffPin staff={open.staff} onClose={close} /> : null}
      {open?.task === "invite" ? <DashboardStaffInvite staff={open.staff} onClose={close} /> : null}
      {open?.task === "end" ? <DashboardStaffEnd staff={open.staff} onClose={close} /> : null}
    </>
  );
}
