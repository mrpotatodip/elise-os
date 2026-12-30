import { Effect } from "effect";
import { parseId, parseInstant, parseLocalTime, parseTimeZone } from "@repo/core";
import { findStore, hasPriceDimensions, loadPriceData } from "@repo/db";
import { type BundleRefusal, resolveBundle, resolvePrice, type Sale } from "@repo/pos";

import type { Quote, QuoteQuery } from "@repo/contracts";
import type { StaffContext, Tx } from "@repo/db";

import { type DbError, dbQuery, NotFound, Refused } from "#/lib/effect-runner";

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

const refused = (refusal: BundleRefusal["refused"]) =>
  refusal === "unknown_sku" ? new NotFound() : new Refused({ status: 409, ...REFUSALS[refusal] });

export const getQuoteSvc = (
  tx: Tx,
  staff: StaffContext,
  query: QuoteQuery,
): Effect.Effect<Quote, DbError | NotFound | Refused> =>
  Effect.gen(function* () {
    const store = yield* dbQuery(() => findStore(tx, staff.tenantId, staff.storeIds, query.storeId));
    if (store === null) return yield* new NotFound();
    const storeId = parseId<"Store">(store.id);
    const sale: Sale = {
      skuId: parseId<"Sku">(query.skuId),
      storeId,
      clock: { timezone: parseTimeZone(store.timezone), dayCutoff: parseLocalTime(store.dayCutoffMinutes) },
      at: parseInstant(Date.parse(query.serviceTime ?? query.soldAt)),
      customerGroupId: query.customerGroupId === undefined ? null : parseId<"CustomerGroup">(query.customerGroupId),
      channelId: query.channelId === undefined ? null : parseId<"Channel">(query.channelId),
    };
    const { customerGroupId, channelId } = sale;
    const known = yield* dbQuery(() => hasPriceDimensions(tx, staff.tenantId, customerGroupId, channelId));
    if (!known) return yield* new NotFound();
    const data = yield* dbQuery(() => loadPriceData(tx, staff.tenantId, storeId));
    const resolved = data.bundles.has(sale.skuId) ? resolveBundle(sale, data) : resolvePrice(sale, data);
    if ("refused" in resolved) return yield* refused(resolved.refused);
    return { skuId: sale.skuId, ...("bundle" in resolved ? resolved.bundle : resolved) };
  });
