import type { ReactNode } from "react";

import type { ShiftReport } from "@repo/contracts";

import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { cn } from "#/lib/cn";

import { useDashboardMoney } from "../hooks/use-dashboard-money.ts";
import { useDashboardShift } from "../hooks/use-dashboard-shifts.ts";
import { formatDate, formatMoment } from "../utils/dashboard-moments.ts";
import { DashboardBreadcrumb } from "./dashboard-breadcrumb.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";
import { DashboardVariance } from "./dashboard-variance.tsx";

export type DashboardShiftProps = {
  readonly shiftId: string;
};

type Closed = Extract<ShiftReport, { status: "closed" }>;

const factsOf = (shift: ShiftReport): readonly (readonly [string, ReactNode])[] => {
  const moment = (iso: string) => formatMoment(iso, shift.timezone);
  const opening = [
    ["Terminal", shift.terminalCode],
    ["Cashier", shift.openedByName],
    ["Opened", moment(shift.openedAt)],
  ] as const;
  if (shift.status === "open") return opening;
  return [...opening, ["Closed", moment(shift.closedAt)], ["Closed by", shift.closedByName]] as const;
};

export function DashboardShift({ shiftId }: DashboardShiftProps) {
  const shift = useDashboardShift(shiftId);
  const money = useDashboardMoney();
  if (shift.data === undefined) {
    return <DashboardLoadState error={shift.error} onRetry={() => void shift.refetch()} />;
  }
  const { status, businessDate, terminalCode } = shift.data;
  const title = status === "open" ? "Open shift" : "Closed shift";
  return (
    <>
      <DashboardBreadcrumb
        parent="Shifts"
        to="/dashboard/shifts"
        date={businessDate}
        current={`${terminalCode}, ${formatDate(businessDate)}`}
      />
      <DashboardPageHeader
        title={title}
        description={
          status === "open" ? "Cash figures show after the count." : `Business date ${formatDate(businessDate)}`
        }
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(16rem,1fr)]">
        {shift.data.status === "closed" ? (
          <Cash shift={shift.data} />
        ) : (
          <Card className="grid gap-1 p-6">
            <p className="text-sm text-muted-foreground">Opening float</p>
            <p className="text-3xl font-semibold tabular-nums tracking-tight">{money(shift.data.openingFloat)}</p>
          </Card>
        )}
        <Card>
          <dl className="divide-y text-sm">
            {factsOf(shift.data).map(([label, value]) => (
              <div key={label} className="grid grid-cols-[6rem_minmax(0,1fr)] gap-4 px-5 py-3.5">
                <dt className="text-muted-foreground">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>
    </>
  );
}

// -----
// The count read as a sum: what should be in the drawer, what was, and the gap.
// -----
function Cash({ shift }: { readonly shift: Closed }) {
  const money = useDashboardMoney();
  const lines = [
    { label: "Opening float", sign: "", value: shift.openingFloat },
    { label: "Cash sales", sign: "+", value: shift.cashSales },
    { label: "Paid in", sign: "+", value: shift.paidIn },
    { label: "Payouts", sign: "−", value: shift.payouts },
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle>Variance</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-3xl tracking-tight">
          <DashboardVariance minor={shift.variance} />
        </p>
        {shift.reason ? <p className="mt-1 text-sm">{shift.reason}</p> : null}
        <dl className="mt-4 text-sm tabular-nums">
          {lines.map((line) => (
            <Line key={line.label} label={`${line.sign} ${line.label}`.trim()} value={money(line.value)} />
          ))}
          <Line label="= Expected cash" value={money(shift.expectedCash)} strong />
          <Line label="Counted" value={money(shift.countedCash)} strong />
        </dl>
      </CardContent>
    </Card>
  );
}

function Line({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-6 py-1.5", strong && "border-t py-3 font-semibold")}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
