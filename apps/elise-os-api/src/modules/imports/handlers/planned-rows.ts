import { findBundlesBrokenBy } from "@repo/pos";

import type { BusinessDate } from "@repo/core";
import type { ImportRow } from "@repo/contracts";
import type { PriceData, PriceRow } from "@repo/pos";

export type Prices = { readonly data: PriceData; readonly today: BusinessDate; readonly from: BusinessDate };

export type PlannedRow = {
  readonly line: number;
  readonly key: string;
  readonly problems: string[];
  readonly notes: string[];
  created: boolean;
  changed: boolean;
  price?: PriceRow;
};

// -----
// The file's price rows are judged together, so a bundle's price may rise with
// its part's.
// -----
export const refuseBrokenBundles = (rows: readonly PlannedRow[], prices: Prices) => {
  const priceRows = rows.flatMap((row) => (row.price === undefined ? [] : [row.price]));
  const data = { ...prices.data, rows: [...prices.data.rows, ...priceRows] };
  const broken = findBundlesBrokenBy(priceRows, data, prices.today);
  for (const row of rows) {
    const skuId = row.price?.skuId;
    const breaks = broken.some(
      (bundle) =>
        bundle.skuId === skuId || bundle.components.some((part) => part.pricing === "fixed" && part.skuId === skuId),
    );
    if (breaks) row.problems.push("This price would put a bundle below the sum of its fixed parts");
  }
};

export const toImportRow = ({ line, key, problems, notes, created, changed }: PlannedRow): ImportRow => {
  if (problems.length > 0) return { line, key, outcome: "refused", notes: problems };
  return { line, key, outcome: created ? "created" : changed ? "changed" : "unchanged", notes };
};
