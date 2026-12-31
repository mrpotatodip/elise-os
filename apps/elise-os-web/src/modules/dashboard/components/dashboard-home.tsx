import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import type { ShiftReport, StoreListItem } from "@repo/contracts";

import { useDashboardProducts } from "../hooks/use-dashboard-catalogue.ts";
import { useDashboardShiftList, useDashboardStoreDetail } from "../hooks/use-dashboard-shifts.ts";
import { useDashboardStore } from "../hooks/use-dashboard-store.ts";
import { useDashboardStoresPending } from "../hooks/use-dashboard-stores-pending.ts";
import { useDashboardDailySummary } from "../hooks/use-dashboard-summary.ts";
import { useDashboardSyncActions } from "../hooks/use-dashboard-sync-actions.ts";
import { useDashboardTerminals } from "../hooks/use-dashboard-terminals.ts";
import { useDashboardMe } from "../hooks/use-dashboard.ts";
import { businessDay, formatDate, formatTime } from "../utils/dashboard-moments.ts";
import { actionName, refusalText } from "../utils/dashboard-refusals.ts";
import { totalOf } from "../utils/dashboard-totals.ts";
import { DashboardAmount } from "./dashboard-amount.tsx";
import { DashboardEmpty } from "./dashboard-empty.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";
import { DashboardPanel, DASHBOARD_PANEL_LINK, DASHBOARD_PANEL_ROW } from "./dashboard-panel.tsx";
import { DashboardSkeleton } from "./dashboard-skeleton.tsx";
import { DashboardVariance } from "./dashboard-variance.tsx";

export type DashboardHomeProps = {
  // -----
  // Another module's panels, which the route hands in: this module does not
  // import the ones built on it.
  // -----
  readonly extra?: ReactNode;
};

// -----
// Each card asks only what the signed-in staff member may read, for a module
// that is on, so none of them answers with a refusal.
// -----
export function DashboardHome({ extra }: DashboardHomeProps) {
  const store = useDashboardStore();
  const pending = useDashboardStoresPending();
  const me = useDashboardMe().data;
  const pos = me?.modules?.includes("pos") === true;
  const may = (permission: string) => me?.permissions?.includes(permission) === true;
  const description =
    store === null ? (pending ? undefined : "Pick a store to see what needs you.") : `What needs you at ${store.name}.`;
  return (
    <>
      <DashboardPageHeader title="Home" description={description} />
      {store === null && pending ? <DashboardSkeleton stats={4} tables={2} /> : null}
      {store === null || me === undefined || me === null ? null : (
        <div key={store.id} className="grid items-start gap-6 lg:grid-cols-2">
          {pos && may("report.view") ? <Trading store={store} /> : null}
          {pos ? <RefusedActions storeId={store.id} /> : null}
          {extra}
          {pos ? <NoPrice /> : null}
          {may("terminal.manage") ? <Unpaired storeId={store.id} /> : null}
        </div>
      )}
    </>
  );
}

function Quiet({ title, hint }: { readonly title: string; readonly hint: string }) {
  return <DashboardEmpty title={title} hint={hint} className="py-6" />;
}

function Trading({ store }: { readonly store: StoreListItem }) {
  const detail = useDashboardStoreDetail(store.id);
  const today = detail.data === undefined ? undefined : businessDay(detail.data, Date.now());
  const waiting = <DashboardLoadState error={detail.error} onRetry={() => void detail.refetch()} />;
  return (
    <>
      <DashboardPanel
        title="Today's takings"
        className="lg:col-span-2"
        link={
          <Link to="/dashboard/daily-summary" className={DASHBOARD_PANEL_LINK}>
            Daily summary
          </Link>
        }
      >
        {today === undefined ? waiting : <Takings storeId={store.id} date={today} />}
      </DashboardPanel>
      <DashboardPanel
        title="Cash variance"
        link={
          <Link to="/dashboard/shifts" className={DASHBOARD_PANEL_LINK}>
            Shifts
          </Link>
        }
      >
        {today === undefined ? waiting : <Variance store={store} date={today} />}
      </DashboardPanel>
      <DashboardPanel
        title="Open shifts"
        link={
          <Link to="/dashboard/shifts" className={DASHBOARD_PANEL_LINK}>
            Shifts
          </Link>
        }
      >
        {today === undefined ? waiting : <OpenShifts store={store} date={today} />}
      </DashboardPanel>
    </>
  );
}

function Takings({ storeId, date }: { readonly storeId: string; readonly date: string }) {
  const summary = useDashboardDailySummary(storeId, date);
  if (summary.data === undefined) {
    return <DashboardLoadState error={summary.error} onRetry={() => void summary.refetch()} />;
  }
  const { money, sold } = summary.data;
  const unpaid = totalOf(sold, (row) => row.open.net);
  return (
    <div className="flex flex-wrap items-end gap-x-12 gap-y-4 px-5 py-5">
      <div className="grid gap-1">
        <p className="text-3xl font-semibold tabular-nums tracking-tight">
          <DashboardAmount minor={totalOf(money, (tender) => tender.sales)} />
        </p>
        <p className="text-sm text-muted-foreground">Sales, {formatDate(date)}</p>
      </div>
      {money.map((tender) => (
        <div key={tender.tenderTypeId} className="grid gap-1">
          <p className="text-lg font-medium tabular-nums">
            <DashboardAmount minor={tender.sales} />
          </p>
          <p className="text-sm text-muted-foreground">{tender.tenderName}</p>
        </div>
      ))}
      {unpaid === 0 ? null : (
        <div className="ml-auto grid gap-1 text-right">
          <p className="text-lg font-medium tabular-nums text-status-warning">
            <DashboardAmount minor={unpaid} />
          </p>
          <p className="text-sm text-muted-foreground">Still unpaid on open orders</p>
        </div>
      )}
    </div>
  );
}

type TodayProps = { readonly store: StoreListItem; readonly date: string };

type Closed = Extract<ShiftReport, { status: "closed" }>;

function Variance({ store, date }: TodayProps) {
  const shifts = useDashboardShiftList(store.id, date);
  if (shifts.data === undefined) {
    return <DashboardLoadState error={shifts.error} onRetry={() => void shifts.refetch()} />;
  }
  const closed = shifts.data.filter((shift): shift is Closed => shift.status === "closed");
  const off = closed.filter((shift) => shift.variance !== 0);
  if (off.length === 0) {
    return closed.length === 0 ? (
      <Quiet title="No shift has closed today." hint="Variance shows after a cashier counts the drawer." />
    ) : (
      <Quiet title="Every closed shift balanced." hint="There is no variance to look into." />
    );
  }
  return (
    <ul className="divide-y text-sm">
      {off.map((shift) => (
        <li key={shift.id}>
          <Link to="/dashboard/shifts/$shiftId" params={{ shiftId: shift.id }} className={DASHBOARD_PANEL_ROW}>
            <span className="font-medium">
              {shift.terminalCode}, {shift.openedByName}
            </span>
            <DashboardVariance minor={shift.variance} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function OpenShifts({ store, date }: TodayProps) {
  const shifts = useDashboardShiftList(store.id, date);
  if (shifts.data === undefined) {
    return <DashboardLoadState error={shifts.error} onRetry={() => void shifts.refetch()} />;
  }
  const open = shifts.data.filter((shift) => shift.status === "open");
  if (open.length === 0) {
    return <Quiet title="No shift opened today is still open." hint="An open shift shows here until it is counted." />;
  }
  return (
    <ul className="divide-y text-sm">
      {open.map((shift) => (
        <li key={shift.id}>
          <Link to="/dashboard/shifts/$shiftId" params={{ shiftId: shift.id }} className={DASHBOARD_PANEL_ROW}>
            <span className="font-medium">
              {shift.terminalCode}, {shift.openedByName}
            </span>
            <span className="text-muted-foreground">since {formatTime(shift.openedAt, store.timezone)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function RefusedActions({ storeId }: { readonly storeId: string }) {
  const actions = useDashboardSyncActions(storeId, "open");
  return (
    <DashboardPanel
      title="Refused actions"
      link={
        <Link to="/dashboard/refused-actions" className={DASHBOARD_PANEL_LINK}>
          Resolve
        </Link>
      }
    >
      {actions.data === undefined ? (
        <DashboardLoadState error={actions.error} onRetry={() => void actions.refetch()} />
      ) : actions.data.length === 0 ? (
        <Quiet title="Nothing to resolve." hint="A refused action from a terminal shows here." />
      ) : (
        <ul className="divide-y text-sm">
          {actions.data.slice(0, 4).map((action) => (
            <li key={action.commandId}>
              <Link to="/dashboard/refused-actions" className={DASHBOARD_PANEL_ROW}>
                <span className="grid gap-0.5">
                  <span className="font-medium">
                    {action.terminalCode}: {actionName(action.type)}
                  </span>
                  <span className="text-muted-foreground">{refusalText(action).what}</span>
                </span>
              </Link>
            </li>
          ))}
          {actions.data.length > 4 ? <li className="px-5 py-3">and {actions.data.length - 4} more</li> : null}
        </ul>
      )}
    </DashboardPanel>
  );
}

function NoPrice() {
  const products = useDashboardProducts({ archived: "false" });
  const missing = (products.data ?? []).flatMap((product) =>
    product.skus
      .filter((sku) => !sku.archived && sku.noStandardPrice)
      .map((sku) => ({ id: sku.id, productId: product.id, name: `${product.name} ${sku.variant}`.trim() })),
  );
  return (
    <DashboardPanel
      title="SKUs without a price"
      link={
        <Link to="/dashboard/catalogue" className={DASHBOARD_PANEL_LINK}>
          Catalogue
        </Link>
      }
    >
      {products.data === undefined ? (
        <DashboardLoadState error={products.error} onRetry={() => void products.refetch()} />
      ) : missing.length === 0 ? (
        <Quiet title="Every SKU can be sold." hint="A SKU with no standard price shows here." />
      ) : (
        <ul className="divide-y text-sm">
          {missing.map((sku) => (
            <li key={sku.id}>
              <Link
                to="/dashboard/catalogue/$productId"
                params={{ productId: sku.productId }}
                className={DASHBOARD_PANEL_ROW}
              >
                <span className="font-medium">{sku.name}</span>
                <span className="text-muted-foreground">Cannot be sold</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </DashboardPanel>
  );
}

function Unpaired({ storeId }: { readonly storeId: string }) {
  const terminals = useDashboardTerminals(storeId);
  const unpaired = (terminals.data ?? []).filter((each) => each.status === "unpaired");
  return (
    <DashboardPanel
      title="Unpaired terminals"
      link={
        <Link to="/dashboard/terminals" className={DASHBOARD_PANEL_LINK}>
          Terminals
        </Link>
      }
    >
      {terminals.data === undefined ? (
        <DashboardLoadState error={terminals.error} onRetry={() => void terminals.refetch()} />
      ) : unpaired.length === 0 ? (
        <Quiet title="Every terminal has a tablet." hint="A terminal that needs pairing shows here." />
      ) : (
        <ul className="divide-y text-sm">
          {unpaired.map((terminal) => (
            <li key={terminal.id}>
              <Link to="/dashboard/terminals" className={DASHBOARD_PANEL_ROW}>
                <span className="font-medium">{terminal.code}</span>
                <span className="text-muted-foreground">No tablet paired</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </DashboardPanel>
  );
}
