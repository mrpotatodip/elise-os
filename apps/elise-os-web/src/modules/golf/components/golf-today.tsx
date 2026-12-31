import { Link } from "@tanstack/react-router";

import type { StoreListItem } from "@repo/contracts";

import {
  businessDay,
  DASHBOARD_PANEL_LINK,
  DASHBOARD_PANEL_ROW,
  DashboardLoadState,
  DashboardPanel,
  useDashboardMe,
  useDashboardStore,
  useDashboardStoreDetail,
} from "#/modules/dashboard";

import { useGolfDailyReport } from "../hooks/use-golf-report.ts";

export type GolfTodayProps = { readonly send: typeof fetch };

// -----
// Golf's panel of the home screen: today's passports and the rounds still out.
// -----
export function GolfToday({ send }: GolfTodayProps) {
  const store = useDashboardStore();
  const me = useDashboardMe().data;
  if (store === null || me?.modules?.includes("golf") !== true || me.permissions?.includes("report.view") !== true) {
    return null;
  }
  return <Panel key={store.id} send={send} store={store} />;
}

function Panel({ send, store }: GolfTodayProps & { readonly store: StoreListItem }) {
  const detail = useDashboardStoreDetail(store.id);
  return (
    <DashboardPanel
      title="Golf today"
      link={
        <Link to="/dashboard/golf-report" className={DASHBOARD_PANEL_LINK}>
          Golf report
        </Link>
      }
    >
      {detail.data === undefined ? (
        <DashboardLoadState error={detail.error} onRetry={() => void detail.refetch()} />
      ) : (
        <Rounds send={send} storeId={store.id} date={businessDay(detail.data, Date.now())} />
      )}
    </DashboardPanel>
  );
}

function Rounds({ send, storeId, date }: GolfTodayProps & { readonly storeId: string; readonly date: string }) {
  const report = useGolfDailyReport(send, storeId, date);
  if (report.data === undefined) {
    return <DashboardLoadState error={report.error} onRetry={() => void report.refetch()} />;
  }
  const { passports, roundsNotEnded } = report.data;
  return (
    <>
      <p className="border-b px-5 py-3 text-sm">
        <span className="font-semibold tabular-nums">{passports.length}</span> passports,{" "}
        <span className="font-semibold tabular-nums">{roundsNotEnded.length}</span> rounds not ended
      </p>
      <ul className="divide-y text-sm">
        {roundsNotEnded.slice(0, 4).map((passport) => (
          <li key={passport.orderId}>
            <Link to="/dashboard/golf-report" className={DASHBOARD_PANEL_ROW}>
              <span className="font-medium">{passport.playerName}</span>
              <span className="text-muted-foreground">Passport {passport.paperSerial}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
