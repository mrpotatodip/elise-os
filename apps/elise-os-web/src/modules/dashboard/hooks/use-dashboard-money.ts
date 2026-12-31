import { formatGrouped } from "#/lib/money";

import { useDashboardMe } from "./use-dashboard.ts";

// -----
// Money on a dashboard screen names the tenant's currency. The minus leads.
// -----
export function useDashboardMoney() {
  const currency = useDashboardMe().data?.currency;
  return (minor: number) => {
    const sign = minor < 0 ? "-" : "";
    const size = formatGrouped(Math.abs(minor));
    return currency === undefined ? `${sign}${size}` : `${sign}${currency} ${size}`;
  };
}
