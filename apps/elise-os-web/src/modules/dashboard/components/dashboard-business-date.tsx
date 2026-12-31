import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

import type { Store } from "@repo/contracts";

import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";

import { useDashboardStoreDetail } from "../hooks/use-dashboard-shifts.ts";
import { businessDay, shiftDate } from "../utils/dashboard-moments.ts";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";
import { DashboardSkeleton } from "./dashboard-skeleton.tsx";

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
// today.
// -----
export function DashboardBusinessDate(props: DashboardBusinessDateProps) {
  const store = useDashboardStoreDetail(props.storeId);
  if (store.data === undefined) {
    return (
      <>
        <DashboardPageHeader title={props.title} description={props.description} />
        {store.error === null ? (
          <DashboardSkeleton stats={4} />
        ) : (
          <DashboardLoadState error={store.error} onRetry={() => void store.refetch()} />
        )}
      </>
    );
  }
  const shown = props.date ?? businessDay(store.data, Date.now());
  return (
    <>
      <DashboardPageHeader title={props.title} description={props.description}>
        <Button
          size="icon-sm"
          variant="outline"
          aria-label="Previous day"
          onClick={() => props.onDateChange(shiftDate(shown, -1))}
        >
          <ChevronLeft className="size-4" />
        </Button>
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
        <Button
          size="icon-sm"
          variant="outline"
          aria-label="Next day"
          onClick={() => props.onDateChange(shiftDate(shown, 1))}
        >
          <ChevronRight className="size-4" />
        </Button>
      </DashboardPageHeader>
      {props.children(store.data, shown)}
    </>
  );
}
