import type { CategorySold, TenderMoney } from "@repo/contracts";

import { Card } from "#/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";

import { useDashboardMoney } from "../hooks/use-dashboard-money.ts";
import { useDashboardStore } from "../hooks/use-dashboard-store.ts";
import { useDashboardDailySummary } from "../hooks/use-dashboard-summary.ts";
import { DashboardBusinessDate } from "./dashboard-business-date.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";

export type DashboardDailySummaryProps = {
  readonly date: string | undefined;
  readonly onDateChange: (date: string) => void;
};

const TITLE = "Daily summary";
const DESCRIPTION = "A business date's money by tender type and sales by category. The two need not match.";
const NARROW = "max-sm:px-2";
const AMOUNT = `${NARROW} text-right tabular-nums`;

export function DashboardDailySummary(props: DashboardDailySummaryProps) {
  const store = useDashboardStore();
  if (store === null) return <DashboardPageHeader title={TITLE} description="Pick a store to see its day." />;
  return (
    <DashboardBusinessDate key={store.id} storeId={store.id} title={TITLE} description={DESCRIPTION} {...props}>
      {(picked, date) => <Summary storeId={picked.id} date={date} />}
    </DashboardBusinessDate>
  );
}

function Summary({ storeId, date }: { readonly storeId: string; readonly date: string }) {
  const summary = useDashboardDailySummary(storeId, date);
  if (summary.data === undefined) {
    return <DashboardLoadState error={summary.error} onRetry={() => void summary.refetch()} />;
  }
  return (
    <div className="grid gap-6">
      <section className="grid gap-2">
        <h2 className="text-sm font-medium">Money</h2>
        <MoneyTable money={summary.data.money} />
      </section>
      <section className="grid gap-2">
        <h2 className="text-sm font-medium">Sold</h2>
        <SoldTable sold={summary.data.sold} />
      </section>
    </div>
  );
}

function MoneyTable({ money }: { readonly money: readonly TenderMoney[] }) {
  const amountOf = useDashboardMoney();
  if (money.length === 0) return <p className="text-sm text-muted-foreground">No money moved on this date.</p>;
  return (
    <Card>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className={NARROW}>Tender</TableHead>
            <TableHead className={AMOUNT}>Sales</TableHead>
            <TableHead className={AMOUNT}>Tips</TableHead>
            <TableHead className={AMOUNT}>Paid in</TableHead>
            <TableHead className={AMOUNT}>Payouts</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {money.map((tender) => (
            <TableRow key={tender.tenderTypeId}>
              <TableCell className={NARROW}>{tender.tenderName}</TableCell>
              <TableCell className={AMOUNT}>{amountOf(tender.sales)}</TableCell>
              <TableCell className={AMOUNT}>{amountOf(tender.tips)}</TableCell>
              <TableCell className={AMOUNT}>{amountOf(tender.paidIn)}</TableCell>
              <TableCell className={AMOUNT}>{amountOf(tender.payouts)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}

function SoldTable({ sold }: { readonly sold: readonly CategorySold[] }) {
  const amountOf = useDashboardMoney();
  if (sold.length === 0) return <p className="text-sm text-muted-foreground">Nothing was sold on this date.</p>;
  return (
    <Card>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className={NARROW}>Category</TableHead>
            <TableHead className={AMOUNT}>Paid qty</TableHead>
            <TableHead className={AMOUNT}>Paid net</TableHead>
            <TableHead className={AMOUNT}>Open qty</TableHead>
            <TableHead className={AMOUNT}>Open net</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sold.map((category) => (
            <TableRow key={category.categoryId}>
              <TableCell className={NARROW}>{category.categoryName}</TableCell>
              <TableCell className={AMOUNT}>{category.paid.quantity}</TableCell>
              <TableCell className={AMOUNT}>{amountOf(category.paid.net)}</TableCell>
              <TableCell className={AMOUNT}>{category.open.quantity}</TableCell>
              <TableCell className={AMOUNT}>{amountOf(category.open.net)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
