import { useDashboardMoney } from "../hooks/use-dashboard-money.ts";

export type DashboardVarianceProps = { readonly minor: number };

export function DashboardVariance({ minor }: DashboardVarianceProps) {
  const money = useDashboardMoney();
  if (minor === 0) return <span className="text-muted-foreground">Balanced</span>;
  return (
    <span className={minor > 0 ? "font-medium text-status-warning" : "font-medium text-status-danger"}>
      {minor > 0 ? "Over" : "Short"} {money(Math.abs(minor))}
    </span>
  );
}
