import { useRouterState } from "@tanstack/react-router";
import type { ReactNode } from "react";

import type { Me } from "@repo/contracts";

import { Alert } from "#/components/ui/alert";

import { useDashboardActions } from "../hooks/use-dashboard-actions.ts";
import { useDashboardPickedStore } from "../hooks/use-dashboard-picked-store.ts";
import { useDashboardSidebar } from "../hooks/use-dashboard-sidebar.ts";
import { DashboardStoreContext } from "../hooks/use-dashboard-store.ts";
import { DashboardStoresPendingContext } from "../hooks/use-dashboard-stores-pending.ts";
import { useDashboardStores } from "../hooks/use-dashboard.ts";
import {
  dashboardMenu,
  type DashboardModules,
  mayOpenScreen,
  screenAt,
  SUPERUSER,
} from "../utils/dashboard-navigation.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";
import { DashboardSidebar } from "./dashboard-sidebar.tsx";
import { DashboardStorePicker } from "./dashboard-store-picker.tsx";

export type DashboardFrameProps = {
  readonly me: Me;
  readonly tenantId: string;
  readonly onSwitchTenant: () => void;
  readonly wired: DashboardModules;
  readonly children: ReactNode;
};

export function DashboardFrame({ me, tenantId, onSwitchTenant, wired, children }: DashboardFrameProps) {
  const { signOut } = useDashboardActions();
  const sidebar = useDashboardSidebar();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const stores = useDashboardStores(tenantId);
  const { picked, reading, pick } = useDashboardPickedStore(tenantId);
  const listed = reading ? undefined : stores.data;
  const store = listed?.find((each) => each.id === picked) ?? listed?.[0] ?? null;
  const granted = me.permissions ?? [];
  const permissions = me.superuser === true ? [...granted, SUPERUSER] : granted;
  const modules = me.modules ?? [];

  return (
    <DashboardStoreContext value={store}>
      <DashboardStoresPendingContext value={reading || stores.isPending}>
        <div
          ref={sidebar.shortcut}
          className={
            sidebar.collapsed
              ? "grid min-h-svh grid-cols-[4.75rem_minmax(0,1fr)] print:block print:min-h-0"
              : "grid min-h-svh grid-cols-[16.5rem_minmax(0,1fr)] print:block print:min-h-0"
          }
        >
          <DashboardSidebar
            groups={dashboardMenu(permissions, modules, wired)}
            collapsed={sidebar.collapsed}
            canToggle={sidebar.canToggle}
            onToggle={sidebar.toggle}
            name={me.login.name}
            tenant={me.tenants.find((tenant) => tenant.id === tenantId)?.name ?? ""}
            onSwitchTenant={me.tenants.length > 1 ? onSwitchTenant : null}
            onSignOut={() => signOut.mutate()}
          />
          <div className="min-w-0">
            <header className="sticky top-0 z-10 border-b bg-background/75 backdrop-blur-md print:hidden">
              <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-8">
                <p className="truncate text-sm text-muted-foreground">{screenAt(pathname, wired)?.title ?? "Home"}</p>
                <DashboardStorePicker
                  stores={listed}
                  error={stores.error}
                  selected={store?.id}
                  onSelect={pick}
                  onRetry={() => void stores.refetch()}
                />
              </div>
            </header>
            <main className="mx-auto grid w-full max-w-7xl grid-cols-[minmax(0,1fr)] content-start gap-6 px-4 py-6 sm:px-8 sm:py-8 lg:gap-8 print:block print:max-w-none print:space-y-4 print:p-0">
              {signOut.error === null ? null : <Alert variant="destructive">{dashboardProblem(signOut.error)}</Alert>}
              {mayOpenScreen(pathname, permissions, modules, wired) ? (
                children
              ) : (
                <DashboardPageHeader title="Page not found" />
              )}
            </main>
          </div>
        </div>
      </DashboardStoresPendingContext>
    </DashboardStoreContext>
  );
}
