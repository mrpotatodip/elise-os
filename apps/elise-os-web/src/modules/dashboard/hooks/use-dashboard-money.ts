import { formatAmount } from "#/lib/money";

import { useDashboardMe } from "./use-dashboard.ts";

// -----
// Money on a dashboard screen names the tenant's currency.
// -----
export function useDashboardMoney() {
  const currency = useDashboardMe().data?.currency;
  return (minor: number) => (currency === undefined ? formatAmount(minor) : `${currency} ${formatAmount(minor)}`);
}
