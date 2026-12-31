import type { ReactNode } from "react";

import type { CategorySold, TenderMoney } from "@repo/contracts";

import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "#/components/ui/table";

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
    <div className="grid gap-8">
      <DashboardStats stats={stats} />
      <div className="grid items-start gap-8 2xl:grid-cols-2">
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
  const columns = (
    [
      ["Sales", (tender: TenderMoney) => tender.sales],
      ["Tips", (tender: TenderMoney) => tender.tips],
      ["Paid in", (tender: TenderMoney) => tender.paidIn],
      ["Payouts", (tender: TenderMoney) => tender.payouts],
    ] as const
  ).filter(([label, amount]) => label === "Sales" || money.some((tender) => amount(tender) !== 0));
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Tender</TableHead>
          {columns.map(([label]) => (
            <TableHead key={label} className={AMOUNT}>
              {label}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {money.map((tender) => (
          <TableRow key={tender.tenderTypeId}>
            <TableCell>{tender.tenderName}</TableCell>
            {columns.map(([label, amount]) => (
              <TableCell key={label} className={AMOUNT}>
                <DashboardAmount minor={amount(tender)} />
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell>Total</TableCell>
          {columns.map(([label, amount]) => (
            <TableCell key={label} className={AMOUNT}>
              <DashboardAmount minor={totalOf(money, amount)} />
            </TableCell>
          ))}
        </TableRow>
      </TableFooter>
    </Table>
  );
}

function SoldTable({ sold }: { readonly sold: readonly CategorySold[] }) {
  if (sold.length === 0) {
    return (
      <DashboardEmpty title="Nothing was sold on this date." hint="Orders show here as the terminals sync them." />
    );
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Category</TableHead>
          <TableHead className={AMOUNT}>Paid qty</TableHead>
          <TableHead className={AMOUNT}>Paid</TableHead>
          <TableHead className={AMOUNT}>Unpaid qty</TableHead>
          <TableHead className={AMOUNT}>Unpaid</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {sold.map((category) => (
          <TableRow key={category.categoryId}>
            <TableCell>{category.categoryName}</TableCell>
            <TableCell className={AMOUNT}>{category.paid.quantity}</TableCell>
            <TableCell className={AMOUNT}>
              <DashboardAmount minor={category.paid.net} />
            </TableCell>
            <TableCell className={AMOUNT}>{category.open.quantity}</TableCell>
            <TableCell className={AMOUNT}>
              <DashboardAmount minor={category.open.net} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell>Total</TableCell>
          <TableCell className={AMOUNT}>{totalOf(sold, (row) => row.paid.quantity)}</TableCell>
          <TableCell className={AMOUNT}>
            <DashboardAmount minor={totalOf(sold, (row) => row.paid.net)} />
          </TableCell>
          <TableCell className={AMOUNT}>{totalOf(sold, (row) => row.open.quantity)}</TableCell>
          <TableCell className={AMOUNT}>
            <DashboardAmount minor={totalOf(sold, (row) => row.open.net)} />
          </TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  );
}
