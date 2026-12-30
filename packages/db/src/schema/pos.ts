import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { partyCustomerGroups } from "./party.ts";
import { tenants } from "./tenant.ts";

const tenantId = () =>
  uuid()
    .notNull()
    .references(() => tenants.id);

export const posSettings = pgTable("pos_settings", {
  tenantId: uuid()
    .primaryKey()
    .references(() => tenants.id),
  pricesIncludeTax: boolean().notNull().default(true),
  priceDataVersion: bigint({ mode: "number" }).notNull().default(0),
});

export const posCategories = pgTable(
  "pos_categories",
  {
    tenantId: tenantId(),
    id: uuid().notNull(),
    name: text().notNull(),
    archived: boolean().notNull().default(false),
  },
  (table) => [primaryKey({ columns: [table.tenantId, table.id] }), unique().on(table.tenantId, table.name)],
);

export const posTaxClasses = pgTable(
  "pos_tax_classes",
  {
    tenantId: tenantId(),
    id: uuid().notNull(),
    key: text().notNull(),
    name: text().notNull(),
  },
  (table) => [primaryKey({ columns: [table.tenantId, table.id] }), unique().on(table.tenantId, table.key)],
);

export const posChannels = pgTable(
  "pos_channels",
  {
    tenantId: tenantId(),
    id: uuid().notNull(),
    key: text().notNull(),
    name: text().notNull(),
  },
  (table) => [primaryKey({ columns: [table.tenantId, table.id] }), unique().on(table.tenantId, table.key)],
);

export const posProducts = pgTable(
  "pos_products",
  {
    tenantId: tenantId(),
    id: uuid().notNull(),
    categoryId: uuid().notNull(),
    name: text().notNull(),
    archived: boolean().notNull().default(false),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    foreignKey({
      columns: [table.tenantId, table.categoryId],
      foreignColumns: [posCategories.tenantId, posCategories.id],
    }),
    index().on(table.tenantId, table.categoryId),
  ],
);

export const posSkus = pgTable(
  "pos_skus",
  {
    tenantId: tenantId(),
    id: uuid().notNull(),
    productId: uuid().notNull(),
    code: text().notNull(),
    variant: text().notNull().default(""),
    barcode: text(),
    taxClassId: uuid().notNull(),
    unitCost: bigint({ mode: "number" }),
    discountable: boolean().notNull().default(true),
    soldAlone: boolean().notNull().default(true),
    openPrice: boolean().notNull().default(false),
    customerRule: text({ enum: ["none", "any", "person"] })
      .notNull()
      .default("none"),
    archived: boolean().notNull().default(false),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    foreignKey({ columns: [table.tenantId, table.productId], foreignColumns: [posProducts.tenantId, posProducts.id] }),
    foreignKey({
      columns: [table.tenantId, table.taxClassId],
      foreignColumns: [posTaxClasses.tenantId, posTaxClasses.id],
    }),
    unique().on(table.tenantId, table.code),
    uniqueIndex("pos_skus_active_barcode")
      .on(table.tenantId, table.barcode)
      .where(sql`${table.barcode} is not null and not ${table.archived}`),
    index().on(table.tenantId, table.productId),
    check("pos_skus_unit_cost", sql`${table.unitCost} is null or ${table.unitCost} >= 0`),
    check("pos_skus_customer_rule", sql`${table.customerRule} in ('none', 'any', 'person')`),
  ],
);

export const posModifierGroups = pgTable(
  "pos_modifier_groups",
  {
    tenantId: tenantId(),
    id: uuid().notNull(),
    name: text().notNull(),
    required: boolean().notNull().default(false),
    minPicks: integer().notNull().default(0),
    maxPicks: integer().notNull().default(1),
    archived: boolean().notNull().default(false),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    check("pos_modifier_groups_picks", sql`${table.minPicks} >= 0 and ${table.maxPicks} >= ${table.minPicks}`),
    check("pos_modifier_groups_required", sql`not ${table.required} or ${table.minPicks} >= 1`),
  ],
);

export const posModifierChoices = pgTable(
  "pos_modifier_choices",
  {
    tenantId: tenantId(),
    id: uuid().notNull(),
    modifierGroupId: uuid().notNull(),
    skuId: uuid().notNull(),
    position: integer().notNull(),
    archived: boolean().notNull().default(false),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    foreignKey({
      columns: [table.tenantId, table.modifierGroupId],
      foreignColumns: [posModifierGroups.tenantId, posModifierGroups.id],
    }),
    foreignKey({ columns: [table.tenantId, table.skuId], foreignColumns: [posSkus.tenantId, posSkus.id] }),
    index().on(table.tenantId, table.modifierGroupId),
  ],
);

export const posProductModifierGroups = pgTable(
  "pos_product_modifier_groups",
  {
    tenantId: tenantId(),
    productId: uuid().notNull(),
    modifierGroupId: uuid().notNull(),
    position: integer().notNull(),
    archived: boolean().notNull().default(false),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.productId, table.modifierGroupId] }),
    foreignKey({ columns: [table.tenantId, table.productId], foreignColumns: [posProducts.tenantId, posProducts.id] }),
    foreignKey({
      columns: [table.tenantId, table.modifierGroupId],
      foreignColumns: [posModifierGroups.tenantId, posModifierGroups.id],
    }),
  ],
);

export const posBundles = pgTable(
  "pos_bundles",
  {
    tenantId: tenantId(),
    skuId: uuid().notNull(),
    allOrNothing: boolean().notNull().default(false),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.skuId] }),
    foreignKey({ columns: [table.tenantId, table.skuId], foreignColumns: [posSkus.tenantId, posSkus.id] }),
  ],
);

export const posBundleComponents = pgTable(
  "pos_bundle_components",
  {
    tenantId: tenantId(),
    bundleSkuId: uuid().notNull(),
    position: integer().notNull(),
    skuId: uuid().notNull(),
    quantity: integer().notNull(),
    pricing: text({ enum: ["fixed", "share"] }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.bundleSkuId, table.position] }),
    foreignKey({
      columns: [table.tenantId, table.bundleSkuId],
      foreignColumns: [posBundles.tenantId, posBundles.skuId],
    }),
    foreignKey({ columns: [table.tenantId, table.skuId], foreignColumns: [posSkus.tenantId, posSkus.id] }),
    check("pos_bundle_components_quantity", sql`${table.quantity} > 0`),
    check("pos_bundle_components_pricing", sql`${table.pricing} in ('fixed', 'share')`),
  ],
);

export const posPriceLists = pgTable(
  "pos_price_lists",
  {
    tenantId: tenantId(),
    id: uuid().notNull(),
    name: text().notNull(),
    standard: boolean().notNull().default(false),
    priority: integer().notNull(),
    active: boolean().notNull().default(true),
    archived: boolean().notNull().default(false),
    validFrom: date({ mode: "string" }),
    validTo: date({ mode: "string" }),
    days: text().array().notNull(),
    windowStart: integer(),
    windowEnd: integer(),
    storeIds: uuid().array(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    uniqueIndex("pos_price_lists_one_standard")
      .on(table.tenantId)
      .where(sql`${table.standard}`),
    check(
      "pos_price_lists_days",
      sql`${table.days} <@ array['mon','tue','wed','thu','fri','sat','sun','holiday']::text[]`,
    ),
    check(
      "pos_price_lists_window",
      sql`(${table.windowStart} is null and ${table.windowEnd} is null) or (${table.windowStart} between 0 and 1439 and ${table.windowEnd} between 0 and 1439 and ${table.windowStart} <> ${table.windowEnd})`,
    ),
    check(
      "pos_price_lists_dates",
      sql`${table.validFrom} is null or ${table.validTo} is null or ${table.validFrom} <= ${table.validTo}`,
    ),
    check("pos_price_lists_stores", sql`${table.storeIds} is null or cardinality(${table.storeIds}) > 0`),
    check(
      "pos_price_lists_standard",
      sql`(${table.standard} and ${table.priority} = 0 and ${table.active} and not ${table.archived} and ${table.validFrom} is null and ${table.validTo} is null and ${table.windowStart} is null and ${table.storeIds} is null and ${table.days} @> array['mon','tue','wed','thu','fri','sat','sun','holiday']::text[]) or (not ${table.standard} and ${table.priority} >= 1)`,
    ),
  ],
);

export const posPriceRows = pgTable(
  "pos_price_rows",
  {
    tenantId: tenantId(),
    id: uuid().notNull(),
    priceListId: uuid().notNull(),
    skuId: uuid().notNull(),
    price: bigint({ mode: "number" }).notNull(),
    effectiveFrom: date({ mode: "string" }).notNull(),
    customerGroupId: uuid(),
    channelId: uuid(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    foreignKey({
      columns: [table.tenantId, table.priceListId],
      foreignColumns: [posPriceLists.tenantId, posPriceLists.id],
    }),
    foreignKey({ columns: [table.tenantId, table.skuId], foreignColumns: [posSkus.tenantId, posSkus.id] }),
    foreignKey({
      columns: [table.tenantId, table.customerGroupId],
      foreignColumns: [partyCustomerGroups.tenantId, partyCustomerGroups.id],
    }),
    foreignKey({ columns: [table.tenantId, table.channelId], foreignColumns: [posChannels.tenantId, posChannels.id] }),
    unique("pos_price_rows_one_per_start")
      .on(table.tenantId, table.priceListId, table.skuId, table.customerGroupId, table.channelId, table.effectiveFrom)
      .nullsNotDistinct(),
    index().on(table.tenantId, table.priceListId, table.skuId),
    check("pos_price_rows_price", sql`${table.price} >= 0`),
  ],
);
