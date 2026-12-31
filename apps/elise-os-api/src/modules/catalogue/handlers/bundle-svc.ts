import { Effect } from "effect";
import { parseId } from "@repo/core";
import { findBundle, insertBundle } from "@repo/db";
import { checkBundle, type BundleProblem } from "@repo/pos";

import type { Bundle, CreateBundleBody } from "@repo/contracts";
import type { StaffContext, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, NotFound, Refused } from "#/lib/effect-runner";
import { priceDataNow } from "#/lib/price-data-now";
import { type WriteError, writeQuery } from "#/lib/write-query";

// -----
// In the order they are reported: a missing price reads as zero, so it comes
// before the checks that add prices up.
// -----
const PROBLEMS: readonly (readonly [BundleProblem, { readonly code: string; readonly message: string }])[] = [
  ["contains_a_bundle", { code: "BUNDLE_IN_BUNDLE", message: "A bundle cannot contain a bundle" }],
  ["no_share_component", { code: "BUNDLE_NO_SHARE", message: "A bundle needs at least one share component" }],
  ["missing_standard_price", { code: "NO_STANDARD_PRICE", message: "The bundle and its parts need a standard price" }],
  [
    "below_fixed_parts",
    { code: "BUNDLE_BELOW_FIXED_PARTS", message: "The bundle price is below the sum of its fixed parts" },
  ],
  [
    "share_weights_all_zero",
    { code: "BUNDLE_NO_SHARE_WEIGHT", message: "No share part of this bundle has a standard price above zero" },
  ],
];

export const getBundleSvc = (tx: Tx, staff: StaffContext, skuId: string): Effect.Effect<Bundle, DbError | NotFound> =>
  Effect.gen(function* () {
    const bundle = yield* dbQuery(() => findBundle(tx, staff.tenantId, skuId));
    return bundle ?? (yield* new NotFound());
  });

export const createBundleSvc = (
  tx: Tx,
  staff: StaffContext,
  now: AppDeps["now"],
  body: CreateBundleBody & { skuId: string },
): Effect.Effect<Bundle, WriteError> =>
  Effect.gen(function* () {
    const { data, date } = yield* priceDataNow(tx, staff, now);
    const skuId = parseId<"Sku">(body.skuId);
    const components = body.components.map((component) => ({ ...component, skuId: parseId<"Sku">(component.skuId) }));
    if (![skuId, ...components.map((component) => component.skuId)].every((id) => data.skus.has(id))) {
      return yield* new NotFound();
    }
    if (data.bundles.has(skuId)) {
      return yield* new Refused({ status: 409, code: "BUNDLE_EXISTS", message: "This SKU is already a bundle" });
    }
    const problems = checkBundle({ skuId, allOrNothing: body.allOrNothing, components }, data, date);
    const found = PROBLEMS.find(([problem]) => problems.includes(problem));
    if (found !== undefined) return yield* new Refused({ status: 422, ...found[1] });
    yield* writeQuery(() => insertBundle(tx, staff.tenantId, body));
    return body;
  });
