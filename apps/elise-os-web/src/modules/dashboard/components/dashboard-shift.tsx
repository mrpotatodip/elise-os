import { Link } from "@tanstack/react-router";

import type { ShiftReport } from "@repo/contracts";

import { Card } from "#/components/ui/card";

import { useDashboardMoney } from "../hooks/use-dashboard-money.ts";
import { useDashboardShift } from "../hooks/use-dashboard-shifts.ts";
import { formatMoment } from "../utils/dashboard-moments.ts";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";

export type DashboardShiftProps = {
  readonly shiftId: string;
};

const factsOf = (shift: ShiftReport, money: (minor: number) => string) => {
  const moment = (iso: string) => formatMoment(iso, shift.timezone);
  const opening = [
    ["Terminal", shift.terminalCode],
    ["Cashier", shift.openedByName],
    ["Opened", moment(shift.openedAt)],
    ["Opening float", money(shift.openingFloat)],
  ] as const;
  if (shift.status === "open") return opening;
  return [
    ...opening,
    ["Closed", moment(shift.closedAt)],
    ["Closed by", shift.closedByName],
    ["Cash sales", money(shift.cashSales)],
    ["Paid in", money(shift.paidIn)],
    ["Payouts", money(shift.payouts)],
    ["Expected cash", money(shift.expectedCash)],
    ["Count", money(shift.countedCash)],
    ["Variance", money(shift.variance)],
    ["Reason", shift.reason],
  ] as const;
};

export function DashboardShift({ shiftId }: DashboardShiftProps) {
  const shift = useDashboardShift(shiftId);
  const money = useDashboardMoney();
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
          {factsOf(shift.data, money).map(([label, value]) => (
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
