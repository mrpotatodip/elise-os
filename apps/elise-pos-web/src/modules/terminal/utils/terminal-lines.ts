import type { TillLine } from "#/modules/shared";

// -----
// Lines that read the same, shown as one row. Each stays a record of its own:
// voiding the row takes `last`, one of them. A bundle's row holds every line of
// its sales, and `last` is the newest sale's.
// -----
export type LineRow = {
  readonly key: string;
  readonly bundleSkuId: string | null;
  readonly count: number;
  readonly net: number;
  readonly last: readonly TillLine[];
  // -----
  // Every sale in the row, oldest first, so that some of them can be taken.
  // -----
  readonly sales: readonly (readonly TillLine[])[];
};

const likeness = ({ skuId, quantity, net, note, modifierSkuIds }: TillLine) =>
  JSON.stringify([skuId, modifierSkuIds, note, quantity === 0 ? net : net / quantity, quantity === 0]);

const salesOf = (lines: readonly TillLine[]) => {
  const sales = new Map<string, TillLine[]>();
  for (const line of lines) {
    const id = line.bundle?.id ?? line.id;
    sales.set(id, [...(sales.get(id) ?? []), line]);
  }
  return [...sales.values()];
};

export const lineRows = (lines: readonly TillLine[]): LineRow[] => {
  const rows = new Map<string, LineRow>();
  for (const sale of salesOf(lines.filter((line) => line.status === "active"))) {
    const [first] = sale;
    if (first === undefined) continue;
    const bundleSkuId = first.bundle?.skuId ?? null;
    const key = JSON.stringify([bundleSkuId, sale.map(likeness)]);
    const row = rows.get(key);
    const units = bundleSkuId === null ? first.quantity : 1;
    const net = sale.reduce((sum, line) => sum + line.net, 0);
    // -----
    // Put back at the end, so the row sold to last is listed first.
    // -----
    rows.delete(key);
    const sales = [...(row?.sales ?? []), sale];
    rows.set(key, {
      key,
      bundleSkuId,
      count: (row?.count ?? 0) + units,
      net: (row?.net ?? 0) + net,
      last: sale,
      sales,
    });
  }
  return [...rows.values()].toReversed();
};
