import { useState } from "react";

import type { CustomerGroup } from "@repo/contracts";

import { Alert } from "#/components/ui/alert";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { DataTable } from "#/components/ui/data-table";
import { dataTableColumns } from "#/lib/data-table";

import { useDashboardCustomerActions } from "../hooks/use-dashboard-customer-actions.ts";
import { useDashboardCustomerGroups } from "../hooks/use-dashboard-customers.ts";
import { useDashboardMay } from "../hooks/use-dashboard.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { DashboardBreadcrumb } from "./dashboard-breadcrumb.tsx";
import { DashboardEmpty } from "./dashboard-empty.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardNameDialog } from "./dashboard-name-dialog.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";

type GroupRow = {
  readonly group: CustomerGroup;
  readonly pending: boolean;
  readonly onMakeDefault: ((groupId: string) => void) | undefined;
};

function GroupDefault({ group, pending, onMakeDefault }: GroupRow) {
  if (group.isDefault) return <Badge variant="neutral">Default</Badge>;
  if (onMakeDefault === undefined) return null;
  return (
    <Button variant="ghost" disabled={pending} onClick={() => onMakeDefault(group.id)}>
      Make default
    </Button>
  );
}

const column = dataTableColumns<GroupRow>();
const COLUMNS = column.columns([
  column.display({
    id: "name",
    header: "Group",
    meta: { cell: "font-medium" },
    cell: ({ row }) => row.original.group.name,
  }),
  column.display({
    id: "key",
    header: "Key",
    meta: { cell: "text-muted-foreground" },
    cell: ({ row }) => row.original.group.key,
  }),
  column.display({
    id: "default",
    header: () => <span className="sr-only">Default</span>,
    meta: { cell: "text-right" },
    cell: ({ row }) => <GroupDefault {...row.original} />,
  }),
]);

export function DashboardCustomerGroups() {
  const groups = useDashboardCustomerGroups();
  const mayManage = useDashboardMay("customer.manage");
  const { addGroup, makeDefaultGroup } = useDashboardCustomerActions();
  const [adding, setAdding] = useState(false);

  return (
    <>
      <DashboardBreadcrumb parent="Customers" to="/dashboard/customers" current="Customer groups" />
      <DashboardPageHeader
        title="Customer groups"
        description="Prices can depend on a group. A customer with none takes the default."
      >
        {mayManage ? <Button onClick={() => setAdding(true)}>Add group</Button> : null}
      </DashboardPageHeader>
      {makeDefaultGroup.error === null ? null : (
        <Alert variant="destructive">{dashboardProblem(makeDefaultGroup.error)}</Alert>
      )}
      <Card>
        {groups.data === undefined ? (
          <DashboardLoadState error={groups.error} onRetry={() => void groups.refetch()} />
        ) : groups.data.length === 0 ? (
          <DashboardEmpty title="No groups yet." hint="Add a group to price some customers differently." />
        ) : (
          <DataTable
            columns={COLUMNS}
            data={groups.data.map((group) => ({
              group,
              pending: makeDefaultGroup.isPending,
              onMakeDefault: mayManage ? (groupId: string) => makeDefaultGroup.mutate(groupId) : undefined,
            }))}
            rowId={(row) => row.group.id}
          />
        )}
      </Card>
      {adding ? (
        <DashboardNameDialog
          title="Add customer group"
          action="Add group"
          id="customer-group"
          label="Group name"
          keyed
          pending={addGroup.isPending}
          error={addGroup.error}
          onSave={(saved) => addGroup.mutate({ ...saved, isDefault: false }, { onSuccess: () => setAdding(false) })}
          onClose={() => setAdding(false)}
        />
      ) : null}
    </>
  );
}
