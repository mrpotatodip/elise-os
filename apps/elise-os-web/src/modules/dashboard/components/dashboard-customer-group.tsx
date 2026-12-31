import type { Party } from "@repo/contracts";

import { Alert } from "#/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";

import { useDashboardCustomerActions } from "../hooks/use-dashboard-customer-actions.ts";
import { useDashboardCustomerGroups } from "../hooks/use-dashboard-customers.ts";
import { useDashboardMay } from "../hooks/use-dashboard.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardSelectField } from "./dashboard-select-field.tsx";

export type DashboardCustomerGroupProps = { readonly party: Party };

export function DashboardCustomerGroup({ party }: DashboardCustomerGroupProps) {
  const groups = useDashboardCustomerGroups();
  const mayManage = useDashboardMay("customer.manage");
  const { setGroup } = useDashboardCustomerActions();
  const fallback = groups.data?.find((group) => group.isDefault);
  const unset = fallback === undefined ? "No group" : `Default (${fallback.name})`;
  const groupId = party.customer?.groupId ?? null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Customer group</CardTitle>
      </CardHeader>
      <CardContent className="overflow-hidden p-0">
        {groups.data === undefined ? (
          <DashboardLoadState error={groups.error} onRetry={() => void groups.refetch()} />
        ) : (
          <div className="grid gap-3 p-5 text-sm">
            {mayManage ? (
              <DashboardSelectField
                id="customer-group"
                label="Group"
                value={groupId ?? ""}
                options={[
                  { value: "", label: unset },
                  ...groups.data.map((group) => ({ value: group.id, label: group.name })),
                ]}
                onChange={(value) => setGroup.mutate({ partyId: party.id, groupId: value === "" ? null : value })}
              />
            ) : (
              <p>{groups.data.find((group) => group.id === groupId)?.name ?? unset}</p>
            )}
            {setGroup.error === null ? null : <Alert variant="destructive">{dashboardProblem(setGroup.error)}</Alert>}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
