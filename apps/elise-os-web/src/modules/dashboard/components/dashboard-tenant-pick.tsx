import type { Me } from "@repo/contracts";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";

import { useDashboardActions } from "../hooks/use-dashboard-actions.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { DashboardAuthPage } from "./dashboard-auth-page.tsx";

export type DashboardTenantPickProps = {
  readonly me: Me;
  readonly onPicked: () => void;
};

export function DashboardTenantPick({ me, onPicked }: DashboardTenantPickProps) {
  const { selectTenant, signOut } = useDashboardActions();
  const failed = selectTenant.error ?? signOut.error;
  const none = me.tenants.length === 0;
  return (
    <DashboardAuthPage
      title={none ? "No tenant" : "Pick a tenant"}
      description={none ? `${me.login.email} is not active staff of any tenant.` : `Signed in as ${me.login.email}.`}
    >
      <ul className="grid gap-2">
        {me.tenants.map((tenant) => (
          <li key={tenant.id}>
            <Button
              variant="outline"
              size="lg"
              className="w-full justify-start"
              disabled={selectTenant.isPending}
              onClick={() => selectTenant.mutate(tenant.id, { onSuccess: onPicked })}
            >
              {tenant.name}
            </Button>
          </li>
        ))}
      </ul>
      {failed === null ? null : <Alert variant="destructive">{dashboardProblem(failed)}</Alert>}
      <Button variant="ghost" disabled={signOut.isPending} onClick={() => signOut.mutate()}>
        Sign out
      </Button>
    </DashboardAuthPage>
  );
}
