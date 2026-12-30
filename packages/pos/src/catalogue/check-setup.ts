import type { BusinessDate } from "@repo/core";

import type { Bundle, PriceData, PriceRow } from "./catalogue-types.ts";
import { catchAllStandardPrice } from "./resolve-price.ts";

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
