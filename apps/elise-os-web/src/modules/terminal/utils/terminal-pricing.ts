import type { TerminalCopy } from "@repo/contracts";
import { parseBusinessDate, parseId, parseInstant, parseLocalTime, parseTimeZone } from "@repo/core";
import { resolveBundle, resolvePrice, type PriceData, type Sale } from "@repo/pos";

import type { TillOrder } from "./terminal-view.ts";

const optionalId = <Entity extends string>(text: string | null) => (text === null ? null : parseId<Entity>(text));
const optionalDate = (text: string | null) => (text === null ? null : parseBusinessDate(text));

// -----
// The terminal copy as the price rules read it. The copy holds only lists that
// are active and not archived. A SKU of an archived product is archived, as the
// server reads it.
// -----
export const archivedSkuIds = ({ catalogue }: TerminalCopy): ReadonlySet<string> => {
  const gone = new Set(catalogue.products.filter((product) => product.archived).map((product) => product.id));
  return new Set(catalogue.skus.filter((sku) => sku.archived || gone.has(sku.productId)).map((sku) => sku.id));
};

const priceData = (copy: TerminalCopy): PriceData => {
  const { catalogue, prices, store } = copy;
  const archived = archivedSkuIds(copy);
  return {
    version: prices.version,
    skus: new Map(
      catalogue.skus.map(({ barcode: _barcode, id, productId, taxClassId, ...sku }) => [
        parseId<"Sku">(id),
        {
          ...sku,
          archived: archived.has(id),
          id: parseId<"Sku">(id),
          productId: parseId<"Product">(productId),
          taxClassId: parseId<"TaxClass">(taxClassId),
        },
      ]),
    ),
    bundles: new Map(
      catalogue.bundles.map((bundle) => [
        parseId<"Sku">(bundle.skuId),
        {
          ...bundle,
          skuId: parseId<"Sku">(bundle.skuId),
          components: bundle.components.map((part) => ({ ...part, skuId: parseId<"Sku">(part.skuId) })),
        },
      ]),
    ),
    lists: prices.lists.map((list) => ({
      ...list,
      id: parseId<"PriceList">(list.id),
      active: true,
      archived: false,
      validFrom: optionalDate(list.validFrom),
      validTo: optionalDate(list.validTo),
      window:
        list.window === null
          ? null
          : { start: parseLocalTime(list.window.start), end: parseLocalTime(list.window.end) },
      storeIds: list.storeIds === null ? null : list.storeIds.map((storeId) => parseId<"Store">(storeId)),
      createdAt: parseInstant(Date.parse(list.createdAt)),
    })),
    rows: prices.rows.map((row) => ({
      id: parseId<"PriceRow">(row.id),
      priceListId: parseId<"PriceList">(row.priceListId),
      skuId: parseId<"Sku">(row.skuId),
      price: row.price,
      effectiveFrom: parseBusinessDate(row.effectiveFrom),
      customerGroupId: optionalId<"CustomerGroup">(row.customerGroupId),
      channelId: optionalId<"Channel">(row.channelId),
    })),
    holidays: new Set(store.holidays.map((holiday) => parseBusinessDate(holiday.date))),
  };
};

// -----
// What one SKU costs on this order now. Null when the till cannot price it.
// -----
export function orderPrices(copy: TerminalCopy, order: TillOrder, at: number) {
  const data = priceData(copy);
  const customer = copy.customers.find((each) => each.id === order.customerId);
  const saleOf = (skuId: string): Sale => ({
    skuId: parseId<"Sku">(skuId),
    storeId: parseId<"Store">(copy.store.id),
    clock: {
      timezone: parseTimeZone(copy.store.timezone),
      dayCutoff: parseLocalTime(copy.store.dayCutoffMinutes),
    },
    at: parseInstant(at),
    customerGroupId: optionalId<"CustomerGroup">(customer?.customerGroupId ?? null),
    channelId: optionalId<"Channel">(order.channelId),
  });
  return {
    price: (skuId: string) => {
      const price = resolvePrice(saleOf(skuId), data);
      if ("refused" in price) return null;
      const { standardPrice, unitPrice, priceRowId } = price;
      return { standardPrice, unitPrice, priceRowId };
    },
    bundle: (skuId: string) => {
      const bundle = resolveBundle(saleOf(skuId), data);
      return "refused" in bundle ? null : bundle;
    },
  };
}
