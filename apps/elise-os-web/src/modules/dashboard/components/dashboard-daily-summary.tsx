import type { ReactNode } from "react";

import type { CategorySold, TenderMoney } from "@repo/contracts";

import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { DataTable } from "#/components/ui/data-table";
import { dataTableColumns } from "#/lib/data-table";

import { useDashboardStore } from "../hooks/use-dashboard-store.ts";
import { useDashboardDailySummary } from "../hooks/use-dashboard-summary.ts";
import { totalOf } from "../utils/dashboard-totals.ts";
import { DashboardAmount } from "./dashboard-amount.tsx";
import { DashboardBusinessDate } from "./dashboard-business-date.tsx";
import { DashboardEmpty } from "./dashboard-empty.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardNoStore } from "./dashboard-no-store.tsx";
import { DashboardSkeleton } from "./dashboard-skeleton.tsx";
import { DashboardStats } from "./dashboard-stats.tsx";

export type DashboardDailySummaryProps = {
  readonly date: string | undefined;
  readonly onDateChange: (date: string) => void;
};

const TITLE = "Daily summary";
const DESCRIPTION = "Money counts payments taken this day; Sold counts this day's orders, paid or not.";
const AMOUNT = "text-right tabular-nums";
const amountClasses = { head: AMOUNT, cell: AMOUNT };

const originals = <TData,>(rows: ReadonlyArray<{ readonly original: TData }>) => rows.map((row) => row.original);

const tenderColumn = dataTableColumns<TenderMoney>();
const TENDER_COLUMN = tenderColumn.display({
  id: "tender",
  header: "Tender",
  cell: ({ row }) => row.original.tenderName,
  footer: () => "Total",
});

const moneyAmount = (label: string, amount: (tender: TenderMoney) => number) => ({
  label,
  amount,
  column: tenderColumn.display({
    id: label,
    header: label,
    meta: amountClasses,
    cell: ({ row }) => <DashboardAmount minor={amount(row.original)} />,
    footer: ({ table }) => <DashboardAmount minor={totalOf(originals(table.getRowModel().rows), amount)} />,
  }),
});

const MONEY_AMOUNTS = [
  moneyAmount("Sales", (tender) => tender.sales),
  moneyAmount("Tips", (tender) => tender.tips),
  moneyAmount("Paid in", (tender) => tender.paidIn),
  moneyAmount("Payouts", (tender) => tender.payouts),
];

const soldColumn = dataTableColumns<CategorySold>();
const soldQuantity = (id: string, header: string, quantity: (category: CategorySold) => number) =>
  soldColumn.display({
    id,
    header,
    meta: amountClasses,
    cell: ({ row }) => quantity(row.original),
    footer: ({ table }) => totalOf(originals(table.getRowModel().rows), quantity),
  });
const soldNet = (id: string, header: string, net: (category: CategorySold) => number) =>
  soldColumn.display({
    id,
    header,
    meta: amountClasses,
    cell: ({ row }) => <DashboardAmount minor={net(row.original)} />,
    footer: ({ table }) => <DashboardAmount minor={totalOf(originals(table.getRowModel().rows), net)} />,
  });

const SOLD_COLUMNS = soldColumn.columns([
  soldColumn.display({
    id: "category",
    header: "Category",
    cell: ({ row }) => row.original.categoryName,
    footer: () => "Total",
  }),
  soldQuantity("paidQuantity", "Paid qty", (category) => category.paid.quantity),
  soldNet("paid", "Paid", (category) => category.paid.net),
  soldQuantity("openQuantity", "Unpaid qty", (category) => category.open.quantity),
  soldNet("open", "Unpaid", (category) => category.open.net),
]);

export function DashboardDailySummary(props: DashboardDailySummaryProps) {
  const store = useDashboardStore();
  if (store === null) return <DashboardNoStore title={TITLE} hint="Pick a store to see its day." />;
  return (
    <DashboardBusinessDate key={store.id} storeId={store.id} title={TITLE} description={DESCRIPTION} {...props}>
      {(picked, date) => <Summary storeId={picked.id} date={date} />}
    </DashboardBusinessDate>
  );
}

function Summary({ storeId, date }: { readonly storeId: string; readonly date: string }) {
  const summary = useDashboardDailySummary(storeId, date);
  if (summary.data === undefined) {
    if (summary.error === null) return <DashboardSkeleton stats={5} tables={2} />;
    return <DashboardLoadState error={summary.error} onRetry={() => void summary.refetch()} />;
  }
  const { money, sold } = summary.data;
  const stats = [
    { label: "Sales taken", value: <DashboardAmount minor={totalOf(money, (tender) => tender.sales)} /> },
    { label: "Tips", value: <DashboardAmount minor={totalOf(money, (tender) => tender.tips)} /> },
    { label: "Payouts", value: <DashboardAmount minor={totalOf(money, (tender) => tender.payouts)} /> },
    { label: "Sold, paid", value: <DashboardAmount minor={totalOf(sold, (row) => row.paid.net)} /> },
    { label: "Sold, unpaid", value: <DashboardAmount minor={totalOf(sold, (row) => row.open.net)} /> },
  ];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8">
      <DashboardStats stats={stats} />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 2xl:grid-cols-2">
        <Section title="Money">
          <MoneyTable money={money} />
        </Section>
        <Section title="Sold">
          <SoldTable sold={sold} />
        </Section>
      </div>
    </div>
  );
}

function Section({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  return (
    <section aria-label={title}>
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
        </CardHeader>
        <CardContent className="overflow-hidden p-0">{children}</CardContent>
      </Card>
    </section>
  );
}

function MoneyTable({ money }: { readonly money: readonly TenderMoney[] }) {
  if (money.length === 0) {
    return (
      <DashboardEmpty title="No money moved on this date." hint="Payments show here as the terminals sync them." />
    );
  }
  // -----
  // A column nothing moved in says nothing, so it is left out.
  // -----
  const moved = MONEY_AMOUNTS.filter(({ label, amount }) => label === "Sales" || money.some((each) => amount(each)));
  return (
    <DataTable
      columns={[TENDER_COLUMN, ...moved.map((each) => each.column)]}
      data={money}
      rowId={(tender) => tender.tenderTypeId}
    />
  );
}

function SoldTable({ sold }: { readonly sold: readonly CategorySold[] }) {
  if (sold.length === 0) {
    return (
      <DashboardEmpty title="Nothing was sold on this date." hint="Orders show here as the terminals sync them." />
    );
  }
  return <DataTable columns={SOLD_COLUMNS} data={sold} rowId={(category) => category.categoryId} />;
}
