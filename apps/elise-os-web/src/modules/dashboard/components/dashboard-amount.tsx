import { useDashboardMoney } from "../hooks/use-dashboard-money.ts";

export type DashboardAmountProps = { readonly minor: number };

export function DashboardAmount({ minor }: DashboardAmountProps) {
  const money = useDashboardMoney();
  return <span className={minor === 0 ? "text-muted-foreground/60" : undefined}>{money(minor)}</span>;
}
