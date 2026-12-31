import { totalOf } from "../utils/dashboard-totals.ts";
import { DashboardVariance } from "./dashboard-variance.tsx";

export type DashboardVarianceTotalsProps = { readonly variances: readonly number[] };

// -----
// What was short and what was over, apart: netted, one hides the other.
// -----
export function DashboardVarianceTotals({ variances }: DashboardVarianceTotalsProps) {
  const short = totalOf(variances, (variance) => Math.min(variance, 0));
  const over = totalOf(variances, (variance) => Math.max(variance, 0));
  if (short === 0 && over === 0) return <DashboardVariance minor={0} />;
  return (
    <span className="grid justify-items-start text-lg">
      {short === 0 ? null : <DashboardVariance minor={short} />}
      {over === 0 ? null : <DashboardVariance minor={over} />}
    </span>
  );
}
