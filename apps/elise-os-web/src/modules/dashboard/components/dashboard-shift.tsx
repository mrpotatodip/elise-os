import { Link } from "@tanstack/react-router";

import type { ShiftReport } from "@repo/contracts";

import { Card } from "#/components/ui/card";
import { formatAmount } from "#/lib/money";

import { useDashboardShift } from "../hooks/use-dashboard-shifts.ts";
import { useDashboardStore } from "../hooks/use-dashboard-store.ts";
import { formatMoment } from "../utils/dashboard-moments.ts";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";

export type DashboardShiftProps = {
  readonly shiftId: string;
};

const factsOf = (shift: ShiftReport, timeZone: string | undefined) => {
  const moment = (iso: string) => formatMoment(iso, timeZone ?? "UTC");
  const opening = [
    ["Terminal", shift.terminalCode],
    ["Cashier", shift.openedByName],
    ["Opened", moment(shift.openedAt)],
    ["Opening float", formatAmount(shift.openingFloat)],
  ] as const;
  if (shift.status === "open") return opening;
  return [
    ...opening,
    ["Closed", moment(shift.closedAt)],
    ["Closed by", shift.closedByName],
    ["Cash sales", formatAmount(shift.cashSales)],
    ["Paid in", formatAmount(shift.paidIn)],
    ["Payouts", formatAmount(shift.payouts)],
    ["Expected cash", formatAmount(shift.expectedCash)],
    ["Count", formatAmount(shift.countedCash)],
    ["Variance", formatAmount(shift.variance)],
    ["Reason", shift.reason],
  ] as const;
};

export function DashboardShift({ shiftId }: DashboardShiftProps) {
  const shift = useDashboardShift(shiftId);
  const store = useDashboardStore();
  if (shift.data === undefined) {
    return <DashboardLoadState error={shift.error} onRetry={() => void shift.refetch()} />;
  }
  const { status, businessDate } = shift.data;
  return (
    <>
      <DashboardPageHeader
        title={status === "open" ? "Open shift" : "Closed shift"}
        description={status === "open" ? "Cash figures show after the count." : `Business date ${businessDate}`}
      >
        <Link to="/dashboard/shifts" search={{ date: businessDate }} className="text-sm underline">
          Back to shifts
        </Link>
      </DashboardPageHeader>
      <Card>
        <dl className="divide-y text-sm">
          {factsOf(shift.data, store?.timezone).map(([label, value]) => (
            <div key={label} className="grid grid-cols-[10rem_minmax(0,1fr)] gap-4 px-5 py-3.5">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </>
  );
}
