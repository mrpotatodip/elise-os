import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";

import { dashboardApi } from "../api/dashboard-api.ts";
import { DashboardApiContext } from "../hooks/use-dashboard-api.ts";
import { useDashboardMe } from "../hooks/use-dashboard.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { DashboardAuthPage } from "./dashboard-auth-page.tsx";
import { DashboardFrame } from "./dashboard-frame.tsx";
import { DashboardSignIn } from "./dashboard-sign-in.tsx";
import { DashboardTenantPick } from "./dashboard-tenant-pick.tsx";

export type DashboardMainProps = {
  readonly send: typeof fetch;
  readonly children: ReactNode;
};

const newQueryClient = () =>
  new QueryClient({
    defaultOptions: { queries: { networkMode: "always", retry: false }, mutations: { networkMode: "always" } },
  });

export function DashboardMain({ send, children }: DashboardMainProps) {
  const [queryClient] = useState(newQueryClient);
  const [api] = useState(() => dashboardApi(send));
  return (
    <QueryClientProvider client={queryClient}>
      <DashboardApiContext value={api}>
        <div data-app="dashboard">
          <DashboardGate>{children}</DashboardGate>
        </div>
      </DashboardApiContext>
    </QueryClientProvider>
  );
}

function DashboardGate({ children }: { readonly children: ReactNode }) {
  const me = useDashboardMe();
  const [switching, setSwitching] = useState(false);

  if (me.data === undefined) {
    return (
      <DashboardAuthPage title="Dashboard" description={me.error === null ? "Loading…" : "It did not open."}>
        {me.error === null ? null : (
          <>
            <Alert>{dashboardProblem(me.error)}</Alert>
            <Button size="large" onClick={() => void me.refetch()}>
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
    <DashboardFrame key={tenantId} me={me.data} tenantId={tenantId} onSwitchTenant={() => setSwitching(true)}>
      {children}
    </DashboardFrame>
  );
}
