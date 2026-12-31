import type { PriceRowListItem } from "@repo/contracts";

// -----
// The rows of one SKU for one group and channel: what it costs now, what it will
// cost, and what it cost.
// -----
export type DashboardPriceLine = {
  readonly key: string;
  readonly first: PriceRowListItem;
  readonly current: PriceRowListItem | undefined;
  readonly scheduled: readonly PriceRowListItem[];
  readonly history: readonly PriceRowListItem[];
};

const byDate = (a: PriceRowListItem, b: PriceRowListItem) => a.effectiveFrom.localeCompare(b.effectiveFrom);

export const priceLines = (rows: readonly PriceRowListItem[]): DashboardPriceLine[] => {
  const grouped = new Map<string, PriceRowListItem[]>();
  for (const row of rows) {
    const key = `${row.skuId}|${row.customerGroupId ?? ""}|${row.channelId ?? ""}`;
    grouped.set(key, [...(grouped.get(key) ?? []), row]);
  }
  return [...grouped].flatMap(([key, group]) => {
    const [first] = group;
    if (first === undefined) return [];
    return {
      key,
      first,
      current: group.find((row) => row.status === "current"),
      scheduled: group.filter((row) => row.status === "scheduled").toSorted(byDate),
      history: group.filter((row) => row.status === "past").toSorted((a, b) => byDate(b, a)),
    };
  });
};
