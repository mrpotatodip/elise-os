import { Effect } from "effect";
import { parseId, parseInstant, parseLocalTime, parseTimeZone } from "@repo/core";
import { findStore, hasPriceDimensions, loadPriceData } from "@repo/db";
import { resolveBundle, resolvePrice, type Sale } from "@repo/pos";

import type { Quote, QuoteQuery } from "@repo/contracts";
import type { StaffContext, Tx } from "@repo/db";

import { type DbError, dbQuery, NotFound, type Refused } from "#/lib/effect-runner";
import { priceRefused } from "#/lib/price-refusals";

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
    if ("refused" in resolved) return yield* priceRefused(resolved.refused);
    return { skuId: sale.skuId, ...("bundle" in resolved ? resolved.bundle : resolved) };
  });
