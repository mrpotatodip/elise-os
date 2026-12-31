import type { RowData } from "@tanstack/react-table";
import type { GolfDailyReport as Report, ReportPassport, RoundState } from "@repo/contracts";

import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { DataTable } from "#/components/ui/data-table";
import { type DataTableColumns, dataTableColumns } from "#/lib/data-table";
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

const passport = dataTableColumns<ReportPassport>();
const PASSPORT_COLUMNS = passport.columns([
  passport.display({ id: "number", header: "Number", cell: ({ row }) => row.original.number }),
  passport.display({ id: "serial", header: "Serial", cell: ({ row }) => row.original.paperSerial }),
  passport.display({ id: "player", header: "Player", cell: ({ row }) => row.original.playerName }),
  passport.display({ id: "payment", header: "Payment", cell: ({ row }) => STATUS[row.original.status] }),
  passport.display({ id: "checkIn", header: "Check in", cell: ({ row }) => row.original.checkedInBy }),
  passport.display({ id: "checkOut", header: "Check out", cell: ({ row }) => row.original.checkedOutBy ?? "" }),
]);

const round = dataTableColumns<Report["roundsNotEnded"][number]>();
const ROUND_COLUMNS = round.columns([
  round.display({ id: "number", header: "Number", cell: ({ row }) => row.original.number }),
  round.display({ id: "serial", header: "Serial", cell: ({ row }) => row.original.paperSerial }),
  round.display({ id: "player", header: "Player", cell: ({ row }) => row.original.playerName }),
  round.display({ id: "round", header: "Round", cell: ({ row }) => ROUND[row.original.roundState] }),
]);

type Amounted = { readonly total: number };
const sum = (rows: ReadonlyArray<{ readonly original: Amounted }>) =>
  rows.reduce((total, row) => total + row.original.total, 0);

const caddieFee = dataTableColumns<Report["caddieFees"][number]>();
const CADDIE_FEE_COLUMNS = caddieFee.columns([
  caddieFee.display({
    id: "number",
    header: "Number",
    cell: ({ row }) => row.original.number ?? "",
    footer: () => "Total",
  }),
  caddieFee.display({ id: "caddie", header: "Caddie", cell: ({ row }) => row.original.name ?? "No caddie" }),
  caddieFee.display({
    id: "total",
    header: "Total",
    meta: { head: AMOUNT, cell: AMOUNT },
    cell: ({ row }) => <DashboardAmount minor={row.original.total} />,
    footer: ({ table }) => <DashboardAmount minor={sum(table.getRowModel().rows)} />,
  }),
]);

const outletSales = dataTableColumns<Report["outletSales"][number]>();
const OUTLET_SALES_COLUMNS = outletSales.columns([
  outletSales.display({
    id: "outlet",
    header: "Outlet",
    cell: ({ row }) => row.original.name ?? "No outlet",
    footer: () => "Total",
  }),
  outletSales.display({
    id: "total",
    header: "Total",
    meta: { head: AMOUNT, cell: AMOUNT },
    cell: ({ row }) => <DashboardAmount minor={row.original.total} />,
    footer: ({ table }) => <DashboardAmount minor={sum(table.getRowModel().rows)} />,
  }),
]);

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
        columns={PASSPORT_COLUMNS}
        data={report.passports}
        rowId={(row) => row.orderId}
      />
      <Section
        title="Rounds not ended"
        empty="Every round of this date has ended."
        hint="There is no round to follow up."
        columns={ROUND_COLUMNS}
        data={report.roundsNotEnded}
        rowId={(row) => row.orderId}
      />
      <div className="grid items-start gap-8 xl:grid-cols-2">
        <Section
          title="Caddie fees"
          empty="No caddie fee was sold on this date."
          hint="Fees show here as the terminals sync them."
          columns={CADDIE_FEE_COLUMNS}
          data={report.caddieFees}
          rowId={(row) => row.caddieId ?? ""}
        />
        <Section
          title="Sales by outlet"
          empty="Nothing was sold on this date."
          hint="Sales show here as the terminals sync them."
          columns={OUTLET_SALES_COLUMNS}
          data={report.outletSales}
          rowId={(row) => row.outletId ?? ""}
        />
      </div>
    </div>
  );
}

type SectionProps<TData extends RowData> = {
  readonly title: string;
  readonly empty: string;
  readonly hint: string;
  readonly columns: DataTableColumns<TData>;
  readonly data: ReadonlyArray<TData>;
  readonly rowId: (row: TData) => string;
};

function Section<TData extends RowData>({ title, empty, hint, columns, data, rowId }: SectionProps<TData>) {
  return (
    <section aria-label={title}>
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
        </CardHeader>
        <CardContent className="overflow-hidden p-0">
          {data.length === 0 ? (
            <DashboardEmpty title={empty} hint={hint} />
          ) : (
            <DataTable columns={columns} data={data} rowId={rowId} />
          )}
        </CardContent>
      </Card>
    </section>
  );
}
