import { Link } from "@tanstack/react-router";
import { businessDateOf, parseInstant, parseLocalTime, parseTimeZone } from "@repo/core";

import type { Store } from "@repo/contracts";

import { Card } from "#/components/ui/card";
import { Input } from "#/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";
import { formatAmount } from "#/lib/money";

import { useDashboardShiftList, useDashboardStoreDetail } from "../hooks/use-dashboard-shifts.ts";
import { useDashboardStore } from "../hooks/use-dashboard-store.ts";
import { formatMoment } from "../utils/dashboard-moments.ts";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";

export type DashboardShiftsProps = {
  readonly date: string | undefined;
  readonly onDateChange: (date: string) => void;
};

const TITLE = "Shifts";
const DESCRIPTION = "Each shift of a business date, with its count and variance.";

export function DashboardShifts(props: DashboardShiftsProps) {
  const store = useDashboardStore();
  if (store === null) return <DashboardPageHeader title={TITLE} description="Pick a store to see its shifts." />;
  return <StoreShifts key={store.id} storeId={store.id} {...props} />;
}

function StoreShifts({ storeId, date, onDateChange }: DashboardShiftsProps & { readonly storeId: string }) {
  const store = useDashboardStoreDetail(storeId);
  if (store.data === undefined) {
    return <DashboardLoadState error={store.error} onRetry={() => void store.refetch()} />;
  }
  const today = businessDateOf(parseInstant(Date.now()), {
    timezone: parseTimeZone(store.data.timezone),
    dayCutoff: parseLocalTime(store.data.dayCutoffMinutes),
  });
  const shown = date ?? today;
  return (
    <>
      <DashboardPageHeader title={TITLE} description={DESCRIPTION}>
        <Input
          type="date"
          density="compact"
          aria-label="Business date"
          className="w-44"
          value={shown}
          onChange={(event) => {
            if (event.target.value !== "") onDateChange(event.target.value);
          }}
        />
      </DashboardPageHeader>
      <ShiftTable store={store.data} date={shown} />
    </>
  );
}

function ShiftTable({ store, date }: { readonly store: Store; readonly date: string }) {
  const shifts = useDashboardShiftList(store.id, date);
  if (shifts.data === undefined) {
    return <DashboardLoadState error={shifts.error} onRetry={() => void shifts.refetch()} />;
  }
  if (shifts.data.length === 0) return <p className="text-sm text-muted-foreground">No shift opened on this date.</p>;
  return (
    <Card>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Opened</TableHead>
            <TableHead>Terminal</TableHead>
            <TableHead>Cashier</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Expected</TableHead>
            <TableHead className="text-right">Counted</TableHead>
            <TableHead className="text-right">Variance</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {shifts.data.map((shift) => (
            <TableRow key={shift.id}>
              <TableCell>
                <Link to="/dashboard/shifts/$shiftId" params={{ shiftId: shift.id }} className="font-medium underline">
                  {formatMoment(shift.openedAt, store.timezone)}
                </Link>
              </TableCell>
              <TableCell>{shift.terminalCode}</TableCell>
              <TableCell>{shift.openedByName}</TableCell>
              <TableCell>{shift.status === "open" ? "Open" : "Closed"}</TableCell>
              <TableCell className="text-right tabular-nums">
                {shift.status === "open" ? "—" : formatAmount(shift.expectedCash)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {shift.status === "open" ? "—" : formatAmount(shift.countedCash)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {shift.status === "open" ? "—" : formatAmount(shift.variance)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
