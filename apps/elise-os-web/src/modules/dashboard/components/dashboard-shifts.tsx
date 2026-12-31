import { Link } from "@tanstack/react-router";

import type { ShiftReport, Store } from "@repo/contracts";

import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";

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
    <div className="grid gap-8">
      <DashboardStats stats={stats} />
      {open.length === 0 ? null : (
        <section aria-label="Open">
          <Card>
            <CardHeader>
              <CardTitle>Open</CardTitle>
            </CardHeader>
            <CardContent className="overflow-hidden p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Opened</TableHead>
                    <TableHead>Terminal</TableHead>
                    <TableHead>Cashier</TableHead>
                    <TableHead className={AMOUNT}>Opening float</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {open.map((shift) => (
                    <TableRow key={shift.id} className="relative">
                      <Opened shift={shift} timeZone={store.timezone} />
                      <TableCell className={AMOUNT}>
                        <DashboardAmount minor={shift.openingFloat} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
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
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Opened</TableHead>
                    <TableHead>Terminal</TableHead>
                    <TableHead>Cashier</TableHead>
                    <TableHead className={AMOUNT}>Expected</TableHead>
                    <TableHead className={AMOUNT}>Counted</TableHead>
                    <TableHead className={AMOUNT}>Variance</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {closed.map((shift) => (
                    <TableRow key={shift.id} className="relative">
                      <Opened shift={shift} timeZone={store.timezone} />
                      <TableCell className={AMOUNT}>
                        <DashboardAmount minor={shift.expectedCash} />
                      </TableCell>
                      <TableCell className={AMOUNT}>
                        <DashboardAmount minor={shift.countedCash} />
                      </TableCell>
                      <TableCell className={AMOUNT}>
                        <DashboardVariance minor={shift.variance} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </section>
      )}
    </div>
  );
}

// -----
// The link covers its whole row, so a click anywhere on it opens the shift.
// -----
function Opened({ shift, timeZone }: { readonly shift: ShiftReport; readonly timeZone: string }) {
  return (
    <>
      <TableCell>
        <Link
          to="/dashboard/shifts/$shiftId"
          params={{ shiftId: shift.id }}
          className="font-medium underline-offset-4 after:absolute after:inset-0 hover:underline"
        >
          {formatTime(shift.openedAt, timeZone)}
        </Link>
      </TableCell>
      <TableCell>{shift.terminalCode}</TableCell>
      <TableCell>{shift.openedByName}</TableCell>
    </>
  );
}
