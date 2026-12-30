import { and, asc, eq, getTableColumns } from "drizzle-orm";

import { findPriceRowTie } from "@repo/pos";
import { parseBusinessDate, parseId, parseInstant, parseLocalTime } from "@repo/core";

import type { BusinessDate, Id, MinorUnits } from "@repo/core";
import type { Bundle, PriceData, PriceDay, PriceList, PriceRow, Sku } from "@repo/pos";

import type { Tx } from "./database.ts";
import {
  posBundleComponents,
  posBundles,
  posPriceLists,
  posPriceRows,
  posProducts,
  posSettings,
  posSkus,
  tenantStoreHolidays,
} from "./schema/index.ts";

const PRICE_DAYS: ReadonlySet<string> = new Set(["mon", "tue", "wed", "thu", "fri", "sat", "sun", "holiday"]);

const parsePriceDay = (text: string): PriceDay => {
  if (!PRICE_DAYS.has(text)) throw new RangeError(`Not a price list day: ${text}`);
  // SAFETY: checked above against every price list day.
  return text as PriceDay;
};

const optionalId = <Entity extends string>(text: string | null): Id<Entity> | null =>
  text === null ? null : parseId<Entity>(text);

const optionalDate = (text: string | null): BusinessDate | null => (text === null ? null : parseBusinessDate(text));

const toPriceRow = (row: typeof posPriceRows.$inferSelect): PriceRow => ({
  id: parseId(row.id),
  priceListId: parseId(row.priceListId),
  skuId: parseId(row.skuId),
  price: row.price,
  effectiveFrom: parseBusinessDate(row.effectiveFrom),
  customerGroupId: optionalId(row.customerGroupId),
  channelId: optionalId(row.channelId),
});

export const toPriceList = (list: typeof posPriceLists.$inferSelect): PriceList => ({
  id: parseId(list.id),
  standard: list.standard,
  priority: list.priority,
  active: list.active,
  archived: list.archived,
  validFrom: optionalDate(list.validFrom),
  validTo: optionalDate(list.validTo),
  days: list.days.map(parsePriceDay),
  window:
    list.windowStart === null || list.windowEnd === null
      ? null
      : { start: parseLocalTime(list.windowStart), end: parseLocalTime(list.windowEnd) },
  storeIds: list.storeIds === null ? null : list.storeIds.map((storeId) => parseId<"Store">(storeId)),
  createdAt: parseInstant(list.createdAt.getTime()),
});

const toSku = (sku: typeof posSkus.$inferSelect): Sku => ({
  id: parseId(sku.id),
  productId: parseId(sku.productId),
  code: sku.code,
  variant: sku.variant,
  taxClassId: parseId(sku.taxClassId),
  discountable: sku.discountable,
  soldAlone: sku.soldAlone,
  openPrice: sku.openPrice,
  customerRule: sku.customerRule,
  archived: sku.archived,
});

export async function loadPriceData(tx: Tx, tenantId: Id<"Tenant">, storeId: Id<"Store">): Promise<PriceData> {
  const [settings] = await tx
    .select({ version: posSettings.priceDataVersion })
    .from(posSettings)
    .where(eq(posSettings.tenantId, tenantId));
  // -----
  // A SKU of an archived product is archived to every price rule.
  // -----
  const skus = await tx
    .select({ ...getTableColumns(posSkus), productArchived: posProducts.archived })
    .from(posSkus)
    .innerJoin(posProducts, and(eq(posProducts.tenantId, posSkus.tenantId), eq(posProducts.id, posSkus.productId)))
    .where(eq(posSkus.tenantId, tenantId));
  const bundles = await tx.select().from(posBundles).where(eq(posBundles.tenantId, tenantId));
  const components = await tx
    .select()
    .from(posBundleComponents)
    .where(eq(posBundleComponents.tenantId, tenantId))
    .orderBy(asc(posBundleComponents.bundleSkuId), asc(posBundleComponents.position));
  const lists = await tx
    .select()
    .from(posPriceLists)
    .where(and(eq(posPriceLists.tenantId, tenantId), eq(posPriceLists.archived, false)));
  const rows = await tx.select().from(posPriceRows).where(eq(posPriceRows.tenantId, tenantId));
  const holidays = await tx
    .select({ date: tenantStoreHolidays.date })
    .from(tenantStoreHolidays)
    .where(
      and(
        eq(tenantStoreHolidays.tenantId, tenantId),
        eq(tenantStoreHolidays.storeId, storeId),
        eq(tenantStoreHolidays.archived, false),
      ),
    );

  const bundleMap = new Map<Id<"Sku">, Bundle>(
    bundles.map((bundle) => {
      const skuId = parseId<"Sku">(bundle.skuId);
      const parts = components
        .filter((component) => component.bundleSkuId === bundle.skuId)
        .map((component) => ({
          skuId: parseId<"Sku">(component.skuId),
          quantity: component.quantity,
          pricing: component.pricing,
        }));
      return [skuId, { skuId, allOrNothing: bundle.allOrNothing, components: parts }];
    }),
  );

  return {
    version: settings?.version ?? 0,
    skus: new Map(
      skus.map(({ productArchived, ...sku }) => [
        parseId<"Sku">(sku.id),
        toSku({ ...sku, archived: sku.archived || productArchived }),
      ]),
    ),
    bundles: bundleMap,
    lists: lists.map(toPriceList),
    rows: rows.map(toPriceRow),
    holidays: new Set(holidays.map((holiday) => parseBusinessDate(holiday.date))),
  };
}

export type NewPriceRow = {
  readonly id: Id<"PriceRow">;
  readonly priceListId: Id<"PriceList">;
  readonly skuId: Id<"Sku">;
  readonly price: MinorUnits;
  readonly effectiveFrom: BusinessDate;
  readonly customerGroupId: Id<"CustomerGroup"> | null;
  readonly channelId: Id<"Channel"> | null;
};

export type AddPriceRowResult =
  | { readonly added: PriceRow }
  | { readonly refused: "unknown_price_list" }
  | { readonly refused: "tie"; readonly tiesWith: Id<"PriceRow"> };

export async function addPriceRow(tx: Tx, tenantId: Id<"Tenant">, row: NewPriceRow): Promise<AddPriceRowResult> {
  const [list] = await tx
    .select({ id: posPriceLists.id })
    .from(posPriceLists)
    .where(and(eq(posPriceLists.tenantId, tenantId), eq(posPriceLists.id, row.priceListId)))
    .for("update");
  if (list === undefined) return { refused: "unknown_price_list" };

  const existing = await tx
    .select()
    .from(posPriceRows)
    .where(
      and(
        eq(posPriceRows.tenantId, tenantId),
        eq(posPriceRows.priceListId, row.priceListId),
        eq(posPriceRows.skuId, row.skuId),
      ),
    );
  const tie = findPriceRowTie(row, existing.map(toPriceRow));
  if (tie !== null) return { refused: "tie", tiesWith: tie.id };

  const [inserted] = await tx
    .insert(posPriceRows)
    .values({ tenantId, ...row })
    .returning();
  if (inserted === undefined) throw new Error("The price row insert returned no row");
  return { added: toPriceRow(inserted) };
}
