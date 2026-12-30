import { Link } from "@tanstack/react-router";

import type { Store } from "@repo/contracts";

import { Card } from "#/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";

import { useDashboardMoney } from "../hooks/use-dashboard-money.ts";
import { useDashboardShiftList } from "../hooks/use-dashboard-shifts.ts";
import { useDashboardStore } from "../hooks/use-dashboard-store.ts";
import { formatMoment } from "../utils/dashboard-moments.ts";
import { DashboardBusinessDate } from "./dashboard-business-date.tsx";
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
  return (
    <DashboardBusinessDate key={store.id} storeId={store.id} title={TITLE} description={DESCRIPTION} {...props}>
      {(picked, date) => <ShiftTable store={picked} date={date} />}
    </DashboardBusinessDate>
  );
}

function ShiftTable({ store, date }: { readonly store: Store; readonly date: string }) {
  const shifts = useDashboardShiftList(store.id, date);
  const money = useDashboardMoney();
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
                {shift.status === "open" ? "—" : money(shift.expectedCash)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {shift.status === "open" ? "—" : money(shift.countedCash)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {shift.status === "open" ? "—" : money(shift.variance)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
