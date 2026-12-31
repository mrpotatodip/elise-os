import type { BundleRefusal } from "@repo/pos";

import { NotFound, Refused } from "#/lib/effect-runner";

const REFUSALS = {
  no_standard_price: { code: "NO_STANDARD_PRICE", message: "This SKU has no standard price, so it cannot be sold" },
  sku_archived: { code: "SKU_ARCHIVED", message: "This SKU is archived" },
  open_price_needs_amount: { code: "OPEN_PRICE", message: "Staff type the price of this SKU at the sale" },
  not_a_bundle: { code: "NOT_A_BUNDLE", message: "This SKU is not a bundle" },
  bundle_below_fixed_parts: {
    code: "BUNDLE_BELOW_FIXED_PARTS",
    message: "The bundle price is below the sum of its fixed parts",
  },
  bundle_has_no_share_weight: {
    code: "BUNDLE_NO_SHARE_WEIGHT",
    message: "No share part of this bundle has a standard price above zero",
  },
} as const;

export const priceRefused = (refusal: BundleRefusal["refused"]) =>
  refusal === "unknown_sku" ? new NotFound() : new Refused({ status: 409, ...REFUSALS[refusal] });
