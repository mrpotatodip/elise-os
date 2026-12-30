import type { ReactNode } from "react";
import { businessDateOf, parseInstant, parseLocalTime, parseTimeZone } from "@repo/core";

import type { Store } from "@repo/contracts";

import { Input } from "#/components/ui/input";

import { useDashboardStoreDetail } from "../hooks/use-dashboard-shifts.ts";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";

export type DashboardBusinessDateProps = {
  readonly storeId: string;
  readonly title: string;
  readonly description: string;
  readonly date: string | undefined;
  readonly onDateChange: (date: string) => void;
  readonly children: (store: Store, date: string) => ReactNode;
};

// -----
// A store's page for one business date. With none picked it shows the store's
// today, by its timezone and day cut-off.
// -----
export function DashboardBusinessDate(props: DashboardBusinessDateProps) {
  const store = useDashboardStoreDetail(props.storeId);
  if (store.data === undefined) {
    return <DashboardLoadState error={store.error} onRetry={() => void store.refetch()} />;
  }
  const today = businessDateOf(parseInstant(Date.now()), {
    timezone: parseTimeZone(store.data.timezone),
    dayCutoff: parseLocalTime(store.data.dayCutoffMinutes),
  });
  const shown = props.date ?? today;
  return (
    <>
      <DashboardPageHeader title={props.title} description={props.description}>
        <Input
          type="date"
          density="compact"
          aria-label="Business date"
          className="w-44"
          value={shown}
          onChange={(event) => {
            if (event.target.value !== "") props.onDateChange(event.target.value);
          }}
        />
      </DashboardPageHeader>
      {props.children(store.data, shown)}
    </>
  );
}
