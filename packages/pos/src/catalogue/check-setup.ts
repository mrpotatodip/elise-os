import type { BusinessDate } from "@repo/core";

import type { Bundle, PriceData, PriceRow } from "./catalogue-types.ts";
import { bestRow, catchAllStandardPrice, standardListOf } from "./resolve-price.ts";

type Dimensions = Pick<PriceRow, "customerGroupId" | "channelId">;

export type BundleProblem =
  | "contains_a_bundle"
  | "no_share_component"
  | "share_weights_all_zero"
  | "below_fixed_parts"
  | "missing_standard_price";

const conflicts = (left: Dimensions, right: Dimensions) =>
  (left.customerGroupId !== null && right.customerGroupId !== null && left.customerGroupId !== right.customerGroupId) ||
  (left.channelId !== null && right.channelId !== null && left.channelId !== right.channelId);

const covers = (wider: Dimensions, narrower: Dimensions) =>
  (wider.customerGroupId === null || wider.customerGroupId === narrower.customerGroupId) &&
  (wider.channelId === null || wider.channelId === narrower.channelId);

const sameDimensions = (left: Dimensions, right: Dimensions) =>
  left.customerGroupId === right.customerGroupId && left.channelId === right.channelId;

const union = (left: Dimensions, right: Dimensions): Dimensions => ({
  customerGroupId: left.customerGroupId ?? right.customerGroupId,
  channelId: left.channelId ?? right.channelId,
});

// -----
// Two rows tie when one sale could match both with neither more specific:
// their dimensions overlap but neither covers the other. A row for the
// combination of both settles it, so the tie is allowed once that row exists.
// -----
export function findPriceRowTie(candidate: PriceRow, rows: readonly PriceRow[]): PriceRow | null {
  const sameSku = rows.filter((row) => row.priceListId === candidate.priceListId && row.skuId === candidate.skuId);
  const tie = sameSku.find((row) => {
    if (sameDimensions(row, candidate) || conflicts(row, candidate)) return false;
    if (covers(row, candidate) || covers(candidate, row)) return false;
    const combined = union(row, candidate);
    return !sameSku.some((other) => sameDimensions(other, combined));
  });
  return tie ?? null;
}

const valuesOf = <Value>(values: readonly (Value | null)[]) => [...new Set([null, ...values])];

// -----
// Whether some sale on this list, on or after this date, would take the bundle
// below its fixed parts. A SKU the list does not price keeps its standard price.
// -----
const sellsBelowFixedParts = (bundle: Bundle, listId: PriceRow["priceListId"], from: BusinessDate, data: PriceData) => {
  const skus = new Set([bundle.skuId, ...bundle.components.map((component) => component.skuId)]);
  const rows = data.rows.filter((row) => skus.has(row.skuId));
  const dates = [from, ...rows.map((row) => row.effectiveFrom).filter((date) => date > from)];
  const groups = valuesOf(rows.map((row) => row.customerGroupId));
  const channels = valuesOf(rows.map((row) => row.channelId));
  const standard = standardListOf(data).id;
  return dates.some((date) =>
    groups.some((customerGroupId) =>
      channels.some((channelId) => {
        const priceOf = (skuId: Bundle["skuId"]) => {
          const sale = { skuId, customerGroupId, channelId };
          return (bestRow(listId, sale, date, data.rows) ?? bestRow(standard, sale, date, data.rows))?.price ?? null;
        };
        const whole = priceOf(bundle.skuId);
        const fixed = bundle.components
          .filter((component) => component.pricing === "fixed")
          .reduce((sum, component) => sum + (priceOf(component.skuId) ?? 0) * component.quantity, 0);
        return whole !== null && whole < fixed;
      }),
    ),
  );
};

// -----
// The first bundle that a new price row would take below its fixed parts, where
// the rows before it did not. A standard row is read by every list.
// -----
export function findBundleBrokenBy(candidate: PriceRow, data: PriceData, today: BusinessDate): Bundle | null {
  return findBundlesBrokenBy([candidate], data, today)[0] ?? null;
}

// -----
// The same for rows added together, such as an import: they are judged by what
// they make between them, so a bundle's price may rise with its part's.
// -----
export function findBundlesBrokenBy(candidates: readonly PriceRow[], data: PriceData, today: BusinessDate): Bundle[] {
  const added = new Set(candidates.map((row) => row.id));
  const before = { ...data, rows: data.rows.filter((row) => !added.has(row.id)) };
  const standard = standardListOf(data).id;
  return [...data.bundles.values()].filter((bundle) =>
    candidates.some((candidate) => {
      const touches =
        bundle.skuId === candidate.skuId ||
        bundle.components.some((part) => part.pricing === "fixed" && part.skuId === candidate.skuId);
      if (!touches) return false;
      const from = candidate.effectiveFrom > today ? candidate.effectiveFrom : today;
      const listIds = candidate.priceListId === standard ? data.lists.map((list) => list.id) : [candidate.priceListId];
      return listIds.some(
        (listId) =>
          sellsBelowFixedParts(bundle, listId, from, data) && !sellsBelowFixedParts(bundle, listId, from, before),
      );
    }),
  );
}

export function checkBundle(bundle: Bundle, data: PriceData, date: BusinessDate): BundleProblem[] {
  const problems = new Set<BundleProblem>();
  const holdsBundle = bundle.components.some(
    (component) => component.skuId === bundle.skuId || data.bundles.has(component.skuId),
  );
  const heldByBundle = [...data.bundles.values()].some((other) =>
    other.components.some((component) => component.skuId === bundle.skuId),
  );
  if (holdsBundle || heldByBundle) problems.add("contains_a_bundle");
  const shares = bundle.components.filter((component) => component.pricing === "share");
  if (shares.length === 0) problems.add("no_share_component");

  const standardOf = (skuId: Bundle["skuId"]) => {
    const price = catchAllStandardPrice(skuId, date, data);
    if (price === null) problems.add("missing_standard_price");
    return price ?? 0;
  };
  const weights = shares.map((component) => standardOf(component.skuId) * component.quantity);
  if (shares.length > 0 && !weights.some((weight) => weight > 0)) problems.add("share_weights_all_zero");
  const fixedTotal = bundle.components
    .filter((component) => component.pricing === "fixed")
    .reduce((sum, component) => sum + standardOf(component.skuId) * component.quantity, 0);
  if (standardOf(bundle.skuId) < fixedTotal) problems.add("below_fixed_parts");
  return [...problems];
}
