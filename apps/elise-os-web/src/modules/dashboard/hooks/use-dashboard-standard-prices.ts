import { useDashboardPriceLists, useDashboardPriceRows } from "./use-dashboard-prices.ts";

// -----
// What each SKU costs today on the Standard list with no group or channel: the
// price every other one starts from. `prices` is undefined until it is read.
// -----
export const useDashboardStandardPrices = () => {
  const listId = useDashboardPriceLists().data?.find((list) => list.standard)?.id;
  const rows = useDashboardPriceRows(listId);
  const prices =
    rows.data === undefined
      ? undefined
      : new Map(
          rows.data
            .filter((row) => row.status === "current" && row.customerGroupId === null && row.channelId === null)
            .map((row) => [row.skuId, row.price] as const),
        );
  return { listId, prices };
};
