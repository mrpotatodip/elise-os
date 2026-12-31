import { useState, type ReactNode } from "react";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";

import { useDashboardMe } from "../hooks/use-dashboard.ts";
import type { DashboardModules } from "../utils/dashboard-navigation.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { DashboardAuthPage } from "./dashboard-auth-page.tsx";
import { DashboardFrame } from "./dashboard-frame.tsx";
import { DashboardProvider } from "./dashboard-provider.tsx";
import { DashboardSignIn } from "./dashboard-sign-in.tsx";
import { DashboardTenantPick } from "./dashboard-tenant-pick.tsx";

export type DashboardMainProps = {
  readonly send: typeof fetch;
  // -----
  // The modules' screens. The route passes the web app's set: the dashboard does
  // not import the wiring, which imports modules that import the dashboard.
  // -----
  readonly wired: DashboardModules;
  readonly children: ReactNode;
};

export function DashboardMain({ send, wired, children }: DashboardMainProps) {
  return (
    <DashboardProvider send={send}>
      <DashboardGate wired={wired}>{children}</DashboardGate>
    </DashboardProvider>
  );
}

function DashboardGate({ wired, children }: { readonly wired: DashboardModules; readonly children: ReactNode }) {
  const me = useDashboardMe();
  const [switching, setSwitching] = useState(false);

  if (me.data === undefined) {
    return (
      <DashboardAuthPage title="Dashboard" description={me.error === null ? "Loading…" : "It did not open."}>
        {me.error === null ? null : (
          <>
            <Alert variant="destructive">{dashboardProblem(me.error)}</Alert>
            <Button size="lg" onClick={() => void me.refetch()}>
              Try again
            </Button>
          </>
        )}
      </DashboardAuthPage>
    );
  }
  if (me.data === null) return <DashboardSignIn />;
  const { tenantId } = me.data;
  if (tenantId === null || switching) {
    return <DashboardTenantPick me={me.data} onPicked={() => setSwitching(false)} />;
  }
  return (
    <DashboardFrame
      key={tenantId}
      me={me.data}
      tenantId={tenantId}
      onSwitchTenant={() => setSwitching(true)}
      wired={wired}
    >
      {children}
    </DashboardFrame>
  );
}
