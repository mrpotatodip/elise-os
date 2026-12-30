import type { ReactNode } from "react";
import type { GolfDailyReport as Report, ReportPassport, RoundState } from "@repo/contracts";

import { Card } from "#/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";
import {
  DashboardBusinessDate,
  DashboardLoadState,
  DashboardPageHeader,
  useDashboardMoney,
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
const NARROW = "max-sm:px-2";
const AMOUNT = `${NARROW} text-right tabular-nums`;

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
  if (store === null) return <DashboardPageHeader title={TITLE} description="Pick a store to see its day." />;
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
    return <DashboardLoadState error={report.error} onRetry={() => void report.refetch()} />;
  }
  return <Sections report={report.data} />;
}

function Sections({ report }: { readonly report: Report }) {
  const amountOf = useDashboardMoney();
  return (
    <div className="grid gap-6">
      <Section
        title="Passports"
        empty="No passport was opened on this date."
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
        columns={["Number", "Serial", "Player", "Round"]}
        rows={report.roundsNotEnded.map((each) => ({
          key: each.orderId,
          cells: [each.number, each.paperSerial, each.playerName, ROUND[each.roundState]],
        }))}
      />
      <Section
        title="Caddie fees"
        empty="No caddie fee was sold on this date."
        columns={["Number", "Caddie", "Total"]}
        amountLast
        rows={report.caddieFees.map((each) => ({
          key: each.caddieId ?? "",
          cells: [each.number ?? "", each.name ?? "No caddie", amountOf(each.total)],
        }))}
      />
      <Section
        title="Sales by outlet"
        empty="Nothing was sold on this date."
        columns={["Outlet", "Total"]}
        amountLast
        rows={report.outletSales.map((each) => ({
          key: each.outletId ?? "",
          cells: [each.name ?? "No outlet", amountOf(each.total)],
        }))}
      />
    </div>
  );
}

type SectionProps = {
  readonly title: string;
  readonly empty: string;
  readonly columns: readonly string[];
  readonly rows: readonly { readonly key: string; readonly cells: readonly ReactNode[] }[];
  readonly amountLast?: boolean;
};

function Section({ title, empty, columns, rows, amountLast = false }: SectionProps) {
  const style = (index: number) => (amountLast && index === columns.length - 1 ? AMOUNT : NARROW);
  return (
    <section className="grid gap-2" aria-label={title}>
      <h2 className="text-sm font-medium">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <Card>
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
          </Table>
        </Card>
      )}
    </section>
  );
}
