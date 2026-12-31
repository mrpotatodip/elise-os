import { useState } from "react";

import { Alert } from "#/components/ui/alert";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";

import { useDashboardCustomerActions } from "../hooks/use-dashboard-customer-actions.ts";
import { useDashboardCustomerGroups } from "../hooks/use-dashboard-customers.ts";
import { useDashboardMay } from "../hooks/use-dashboard.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { DashboardBreadcrumb } from "./dashboard-breadcrumb.tsx";
import { DashboardEmpty } from "./dashboard-empty.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardNameDialog } from "./dashboard-name-dialog.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";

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
        {mayManage ? (
          <Button size="compact" onClick={() => setAdding(true)}>
            Add group
          </Button>
        ) : null}
      </DashboardPageHeader>
      {makeDefaultGroup.error === null ? null : <Alert>{dashboardProblem(makeDefaultGroup.error)}</Alert>}
      <Card>
        {groups.data === undefined ? (
          <DashboardLoadState error={groups.error} onRetry={() => void groups.refetch()} />
        ) : groups.data.length === 0 ? (
          <DashboardEmpty title="No groups yet." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Group</TableHead>
                <TableHead>Key</TableHead>
                <TableHead aria-label="Default" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {groups.data.map((group) => (
                <TableRow key={group.id}>
                  <TableCell className="font-medium">{group.name}</TableCell>
                  <TableCell className="text-muted-foreground">{group.key}</TableCell>
                  <TableCell className="text-right">
                    {group.isDefault ? <Badge>Default</Badge> : null}
                    {!group.isDefault && mayManage ? (
                      <Button
                        size="compact"
                        variant="ghost"
                        disabled={makeDefaultGroup.isPending}
                        onClick={() => makeDefaultGroup.mutate(group.id)}
                      >
                        Make default
                      </Button>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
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
