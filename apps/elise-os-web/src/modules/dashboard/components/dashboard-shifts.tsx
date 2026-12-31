import { Link } from "@tanstack/react-router";

import type { ShiftReport, Store } from "@repo/contracts";

import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { DataTable } from "#/components/ui/data-table";
import { dataTableColumns } from "#/lib/data-table";

import { useDashboardShiftList } from "../hooks/use-dashboard-shifts.ts";
import { useDashboardStore } from "../hooks/use-dashboard-store.ts";
import { formatTime } from "../utils/dashboard-moments.ts";
import { totalOf } from "../utils/dashboard-totals.ts";
import { DashboardAmount } from "./dashboard-amount.tsx";
import { DashboardBusinessDate } from "./dashboard-business-date.tsx";
import { DashboardEmpty } from "./dashboard-empty.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardNoStore } from "./dashboard-no-store.tsx";
import { DashboardSkeleton } from "./dashboard-skeleton.tsx";
import { DashboardStats } from "./dashboard-stats.tsx";
import { DashboardVariance } from "./dashboard-variance.tsx";
import { DashboardVarianceTotals } from "./dashboard-variance-totals.tsx";

export type DashboardShiftsProps = {
  readonly date: string | undefined;
  readonly onDateChange: (date: string) => void;
};

const TITLE = "Shifts";
const DESCRIPTION = "Each shift of a business date, with its count and variance.";
const AMOUNT = "text-right tabular-nums";

type Closed = Extract<ShiftReport, { status: "closed" }>;

type ShiftRow<TShift extends ShiftReport> = { readonly shift: TShift; readonly timeZone: string };

// -----
// The link covers its whole row, so a click anywhere on it opens the shift.
// -----
const openedColumns = <TShift extends ShiftReport>() => {
  const column = dataTableColumns<ShiftRow<TShift>>();
  return [
    column.display({
      id: "opened",
      header: "Opened",
      cell: ({ row }) => (
        <Link
          to="/dashboard/shifts/$shiftId"
          params={{ shiftId: row.original.shift.id }}
          className="font-medium underline-offset-4 after:absolute after:inset-0 hover:underline"
        >
          {formatTime(row.original.shift.openedAt, row.original.timeZone)}
        </Link>
      ),
    }),
    column.display({ id: "terminal", header: "Terminal", cell: ({ row }) => row.original.shift.terminalCode }),
    column.display({ id: "cashier", header: "Cashier", cell: ({ row }) => row.original.shift.openedByName }),
  ];
};

const amount = { head: AMOUNT, cell: AMOUNT };

const openColumn = dataTableColumns<ShiftRow<ShiftReport>>();
const OPEN_COLUMNS = openColumn.columns([
  ...openedColumns<ShiftReport>(),
  openColumn.display({
    id: "float",
    header: "Opening float",
    meta: amount,
    cell: ({ row }) => <DashboardAmount minor={row.original.shift.openingFloat} />,
  }),
]);

const closedColumn = dataTableColumns<ShiftRow<Closed>>();
const CLOSED_COLUMNS = closedColumn.columns([
  ...openedColumns<Closed>(),
  closedColumn.display({
    id: "expected",
    header: "Expected",
    meta: amount,
    cell: ({ row }) => <DashboardAmount minor={row.original.shift.expectedCash} />,
  }),
  closedColumn.display({
    id: "counted",
    header: "Counted",
    meta: amount,
    cell: ({ row }) => <DashboardAmount minor={row.original.shift.countedCash} />,
  }),
  closedColumn.display({
    id: "variance",
    header: "Variance",
    meta: amount,
    cell: ({ row }) => <DashboardVariance minor={row.original.shift.variance} />,
  }),
]);

export function DashboardShifts(props: DashboardShiftsProps) {
  const store = useDashboardStore();
  if (store === null) return <DashboardNoStore title={TITLE} hint="Pick a store to see its shifts." />;
  return (
    <DashboardBusinessDate key={store.id} storeId={store.id} title={TITLE} description={DESCRIPTION} {...props}>
      {(picked, date) => <Day store={picked} date={date} />}
    </DashboardBusinessDate>
  );
}

function Day({ store, date }: { readonly store: Store; readonly date: string }) {
  const shifts = useDashboardShiftList(store.id, date);
  if (shifts.data === undefined) {
    if (shifts.error === null) return <DashboardSkeleton stats={4} />;
    return <DashboardLoadState error={shifts.error} onRetry={() => void shifts.refetch()} />;
  }
  if (shifts.data.length === 0) {
    return (
      <Card>
        <DashboardEmpty
          title="No shift opened on this date."
          hint="A shift starts when a cashier counts the opening float on a terminal."
        />
      </Card>
    );
  }
  const open = shifts.data.filter((shift) => shift.status === "open");
  const closed = shifts.data.filter((shift): shift is Closed => shift.status === "closed");
  const stats = [
    { label: "Open shifts", value: open.length },
    { label: "Closed shifts", value: closed.length },
    { label: "Cash counted", value: <DashboardAmount minor={totalOf(closed, (shift) => shift.countedCash)} /> },
    { label: "Variance", value: <DashboardVarianceTotals variances={closed.map((shift) => shift.variance)} /> },
  ];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8">
      <DashboardStats stats={stats} />
      {open.length === 0 ? null : (
        <section aria-label="Open">
          <Card>
            <CardHeader>
              <CardTitle>Open</CardTitle>
            </CardHeader>
            <CardContent className="overflow-hidden p-0">
              <DataTable
                columns={OPEN_COLUMNS}
                data={open.map((shift) => ({ shift, timeZone: store.timezone }))}
                rowId={(row) => row.shift.id}
                rowClassName={() => "relative"}
              />
            </CardContent>
          </Card>
        </section>
      )}
      {closed.length === 0 ? null : (
        <section aria-label="Closed">
          <Card>
            <CardHeader>
              <CardTitle>Closed</CardTitle>
            </CardHeader>
            <CardContent className="overflow-hidden p-0">
              <DataTable
                columns={CLOSED_COLUMNS}
                data={closed.map((shift) => ({ shift, timeZone: store.timezone }))}
                rowId={(row) => row.shift.id}
                rowClassName={() => "relative"}
              />
            </CardContent>
          </Card>
        </section>
      )}
    </div>
  );
}
