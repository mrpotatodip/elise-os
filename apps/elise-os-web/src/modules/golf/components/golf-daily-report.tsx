import type { ReactNode } from "react";
import type { GolfDailyReport as Report, ReportPassport, RoundState } from "@repo/contracts";

import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "#/components/ui/table";
import {
  DashboardAmount,
  DashboardBusinessDate,
  DashboardEmpty,
  DashboardLoadState,
  DashboardNoStore,
  DashboardSkeleton,
  DashboardStats,
  useDashboardStore,
} from "#/modules/dashboard";

import { useGolfDailyReport } from "../hooks/use-golf-report.ts";

export type GolfDailyReportProps = {
  readonly send: typeof fetch;
  readonly date: string | undefined;
  readonly onDateChange: (date: string) => void;
};

const TITLE = "Golf report";
const DESCRIPTION = "A business date's passports, rounds not ended, caddie fees and sales by outlet.";
const AMOUNT = "text-right tabular-nums";

const STATUS = { open: "Open", paid: "Paid", void: "Void" } satisfies Record<ReportPassport["status"], string>;
const ROUND = {
  checked_in: "Checked in",
  started: "Started",
  finished: "Finished",
  partial: "Partial",
  cancelled: "Cancelled",
} satisfies Record<RoundState, string>;

export function GolfDailyReport({ send, date, onDateChange }: GolfDailyReportProps) {
  const store = useDashboardStore();
  if (store === null) return <DashboardNoStore title={TITLE} hint="Pick a store to see its day." />;
  return (
    <DashboardBusinessDate
      key={store.id}
      storeId={store.id}
      title={TITLE}
      description={DESCRIPTION}
      date={date}
      onDateChange={onDateChange}
    >
      {(picked, shown) => <Day send={send} storeId={picked.id} date={shown} />}
    </DashboardBusinessDate>
  );
}

function Day({
  send,
  storeId,
  date,
}: {
  readonly send: typeof fetch;
  readonly storeId: string;
  readonly date: string;
}) {
  const report = useGolfDailyReport(send, storeId, date);
  if (report.data === undefined) {
    return report.error === null ? (
      <DashboardSkeleton stats={4} tables={2} />
    ) : (
      <DashboardLoadState error={report.error} onRetry={() => void report.refetch()} />
    );
  }
  return <Sections report={report.data} />;
}

function Sections({ report }: { readonly report: Report }) {
  const caddieTotal = report.caddieFees.reduce((total, each) => total + each.total, 0);
  const salesTotal = report.outletSales.reduce((total, each) => total + each.total, 0);
  const stats = [
    { label: "Passports", value: report.passports.length },
    { label: "Rounds not ended", value: report.roundsNotEnded.length },
    { label: "Caddie fees", value: <DashboardAmount minor={caddieTotal} /> },
    { label: "Sales incl. open orders", value: <DashboardAmount minor={salesTotal} /> },
  ];
  return (
    <div className="grid gap-8">
      <DashboardStats stats={stats} />
      <Section
        title="Passports"
        empty="No passport was opened on this date."
        hint="A passport opened at a terminal shows here."
        columns={["Number", "Serial", "Player", "Payment", "Check in", "Check out"]}
        rows={report.passports.map((each) => ({
          key: each.orderId,
          cells: [
            each.number,
            each.paperSerial,
            each.playerName,
            STATUS[each.status],
            each.checkedInBy,
            each.checkedOutBy ?? "",
          ],
        }))}
      />
      <Section
        title="Rounds not ended"
        empty="Every round of this date has ended."
        hint="There is no round to follow up."
        columns={["Number", "Serial", "Player", "Round"]}
        rows={report.roundsNotEnded.map((each) => ({
          key: each.orderId,
          cells: [each.number, each.paperSerial, each.playerName, ROUND[each.roundState]],
        }))}
      />
      <div className="grid items-start gap-8 xl:grid-cols-2">
        <Section
          title="Caddie fees"
          empty="No caddie fee was sold on this date."
          hint="Fees show here as the terminals sync them."
          columns={["Number", "Caddie", "Total"]}
          total={caddieTotal}
          rows={report.caddieFees.map((each) => ({
            key: each.caddieId ?? "",
            cells: [each.number ?? "", each.name ?? "No caddie", <DashboardAmount key="total" minor={each.total} />],
          }))}
        />
        <Section
          title="Sales by outlet"
          empty="Nothing was sold on this date."
          hint="Sales show here as the terminals sync them."
          columns={["Outlet", "Total"]}
          total={salesTotal}
          rows={report.outletSales.map((each) => ({
            key: each.outletId ?? "",
            cells: [each.name ?? "No outlet", <DashboardAmount key="total" minor={each.total} />],
          }))}
        />
      </div>
    </div>
  );
}

type SectionProps = {
  readonly title: string;
  readonly empty: string;
  readonly hint: string;
  readonly columns: readonly string[];
  readonly rows: readonly { readonly key: string; readonly cells: readonly ReactNode[] }[];
  // -----
  // Given, the last column holds amounts and the table ends in their sum.
  // -----
  readonly total?: number;
};

function Section({ title, empty, hint, columns, rows, total }: SectionProps) {
  const style = (index: number) => (total !== undefined && index === columns.length - 1 ? AMOUNT : undefined);
  return (
    <section aria-label={title}>
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
        </CardHeader>
        <CardContent className="overflow-hidden p-0">
          {rows.length === 0 ? (
            <DashboardEmpty title={empty} hint={hint} />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  {columns.map((column, index) => (
                    <TableHead key={column} className={style(index)}>
                      {column}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.key}>
                    {columns.map((column, index) => (
                      <TableCell key={column} className={style(index)}>
                        {row.cells[index]}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
              {total === undefined ? null : (
                <TableFooter>
                  <TableRow>
                    <TableCell colSpan={columns.length - 1}>Total</TableCell>
                    <TableCell className={AMOUNT}>
                      <DashboardAmount minor={total} />
                    </TableCell>
                  </TableRow>
                </TableFooter>
              )}
            </Table>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
