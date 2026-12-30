import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { partyCustomerGroups, partyCustomers, partyStaff } from "./party.ts";
import { type CommandAnswer, tenants, tenantStores, tenantTerminals } from "./tenant.ts";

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

export const posShifts = pgTable(
  "pos_shifts",
  {
    tenantId: tenantId(),
    id: uuid().notNull(),
    storeId: uuid().notNull(),
    terminalId: uuid().notNull(),
    openedBy: uuid().notNull(),
    openingFloat: bigint({ mode: "number" }).notNull(),
    openedAt: timestamp({ withTimezone: true }).notNull(),
    closedBy: uuid(),
    closedAt: timestamp({ withTimezone: true }),
    countedCash: bigint({ mode: "number" }),
    expectedCash: bigint({ mode: "number" }),
    variance: bigint({ mode: "number" }),
    closeReason: text(),
    closeCommandId: uuid(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    foreignKey({ columns: [table.tenantId, table.storeId], foreignColumns: [tenantStores.tenantId, tenantStores.id] }),
    foreignKey({
      columns: [table.tenantId, table.terminalId],
      foreignColumns: [tenantTerminals.tenantId, tenantTerminals.id],
    }),
    foreignKey({
      columns: [table.tenantId, table.openedBy],
      foreignColumns: [partyStaff.tenantId, partyStaff.partyId],
    }),
    foreignKey({
      columns: [table.tenantId, table.closedBy],
      foreignColumns: [partyStaff.tenantId, partyStaff.partyId],
    }),
    uniqueIndex("pos_shifts_open_per_terminal")
      .on(table.tenantId, table.terminalId)
      .where(sql`${table.closedAt} is null`),
    index().on(table.tenantId, table.terminalId),
    check("pos_shifts_opening_float", sql`${table.openingFloat} >= 0`),
    check("pos_shifts_counted_cash", sql`${table.countedCash} >= 0`),
    check("pos_shifts_variance", sql`${table.variance} = ${table.countedCash} - ${table.expectedCash}`),
    check(
      "pos_shifts_close",
      sql`num_nulls(${table.closedBy}, ${table.closedAt}, ${table.countedCash}, ${table.expectedCash}, ${table.variance}, ${table.closeReason}, ${table.closeCommandId}) in (0, 7)`,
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

export const posOrderGroups = pgTable(
  "pos_order_groups",
  {
    tenantId: tenantId(),
    id: uuid().notNull(),
    storeId: uuid().notNull(),
    name: text().notNull(),
    organiserId: uuid(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    foreignKey({ columns: [table.tenantId, table.storeId], foreignColumns: [tenantStores.tenantId, tenantStores.id] }),
    foreignKey({
      columns: [table.tenantId, table.organiserId],
      foreignColumns: [partyCustomers.tenantId, partyCustomers.partyId],
    }),
    index().on(table.tenantId, table.storeId),
  ],
);

export const posOrders = pgTable(
  "pos_orders",
  {
    tenantId: tenantId(),
    id: uuid().notNull(),
    storeId: uuid().notNull(),
    terminalId: uuid().notNull(),
    number: text().notNull(),
    customerId: uuid(),
    orderGroupId: uuid(),
    channelId: uuid().notNull(),
    status: text({ enum: ["open", "paid", "void"] })
      .notNull()
      .default("open"),
    version: integer().notNull().default(1),
    openedBy: uuid().notNull(),
    openedAt: timestamp({ withTimezone: true }).notNull(),
    linkedOrderId: uuid(),
    externalId: text(),
    // -----
    // A module keeps the external ID taken after the order closes (ADR 0031).
    // -----
    externalIdHeld: boolean().notNull().default(false),
    // -----
    // The module's preset the order was opened as (ADR 0024).
    // -----
    orderType: text(),
    voidReason: text(),
    voidedBy: uuid(),
    voidedAt: timestamp({ withTimezone: true }),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    foreignKey({ columns: [table.tenantId, table.storeId], foreignColumns: [tenantStores.tenantId, tenantStores.id] }),
    foreignKey({ columns: [table.tenantId, table.linkedOrderId], foreignColumns: [table.tenantId, table.id] }),
    foreignKey({
      columns: [table.tenantId, table.voidedBy],
      foreignColumns: [partyStaff.tenantId, partyStaff.partyId],
    }),
    index().on(table.tenantId, table.linkedOrderId),
    foreignKey({
      columns: [table.tenantId, table.terminalId],
      foreignColumns: [tenantTerminals.tenantId, tenantTerminals.id],
    }),
    foreignKey({
      columns: [table.tenantId, table.customerId],
      foreignColumns: [partyCustomers.tenantId, partyCustomers.partyId],
    }),
    foreignKey({
      columns: [table.tenantId, table.orderGroupId],
      foreignColumns: [posOrderGroups.tenantId, posOrderGroups.id],
    }),
    foreignKey({ columns: [table.tenantId, table.channelId], foreignColumns: [posChannels.tenantId, posChannels.id] }),
    foreignKey({
      columns: [table.tenantId, table.openedBy],
      foreignColumns: [partyStaff.tenantId, partyStaff.partyId],
    }),
    unique("pos_orders_number_per_terminal").on(table.tenantId, table.terminalId, table.number),
    uniqueIndex("pos_orders_open_external_id")
      .on(table.tenantId, sql`lower(${table.externalId})`)
      .where(sql`${table.status} = 'open' or ${table.externalIdHeld}`),
    index().on(table.tenantId, table.storeId, table.status),
    index().on(table.tenantId, table.orderGroupId),
    check("pos_orders_status", sql`${table.status} in ('open', 'paid', 'void')`),
    check("pos_orders_version", sql`${table.version} >= 1`),
    check("pos_orders_void_reason", sql`${table.voidReason} is null or ${table.status} = 'void'`),
  ],
);

export const posOrderLines = pgTable(
  "pos_order_lines",
  {
    tenantId: tenantId(),
    id: uuid().notNull(),
    orderId: uuid().notNull(),
    requestedOrderId: uuid().notNull(),
    splitFromLineId: uuid(),
    status: text({ enum: ["active", "void"] })
      .notNull()
      .default("active"),
    voidReason: text(),
    voidedBy: uuid(),
    voidedAt: timestamp({ withTimezone: true }),
    skuId: uuid().notNull(),
    quantity: integer().notNull(),
    taxClassId: uuid().notNull(),
    standardPrice: bigint({ mode: "number" }).notNull(),
    unitPrice: bigint({ mode: "number" }).notNull(),
    priceRowId: uuid(),
    priceDataVersion: bigint({ mode: "number" }).notNull(),
    net: bigint({ mode: "number" }).notNull(),
    note: text(),
    serviceTime: timestamp({ withTimezone: true }),
    postedBy: uuid().notNull(),
    postedAt: timestamp({ withTimezone: true }).notNull(),
    // -----
    // The terminal that added the line (ADR 0024). Lines made before it was
    // recorded have none.
    // -----
    terminalId: uuid(),
    bundleId: uuid(),
    bundleSkuId: uuid(),
    bundleAllOrNothing: boolean(),
    bundlePricing: text({ enum: ["fixed", "share"] }),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    foreignKey({ columns: [table.tenantId, table.orderId], foreignColumns: [posOrders.tenantId, posOrders.id] }),
    foreignKey({
      columns: [table.tenantId, table.bundleSkuId],
      foreignColumns: [posBundles.tenantId, posBundles.skuId],
    }),
    index().on(table.tenantId, table.bundleId),
    check(
      "pos_order_lines_bundle",
      sql`num_nulls(${table.bundleId}, ${table.bundleSkuId}, ${table.bundleAllOrNothing}, ${table.bundlePricing}) in (0, 4)`,
    ),
    foreignKey({ columns: [table.tenantId, table.skuId], foreignColumns: [posSkus.tenantId, posSkus.id] }),
    foreignKey({
      columns: [table.tenantId, table.taxClassId],
      foreignColumns: [posTaxClasses.tenantId, posTaxClasses.id],
    }),
    foreignKey({
      columns: [table.tenantId, table.priceRowId],
      foreignColumns: [posPriceRows.tenantId, posPriceRows.id],
    }),
    foreignKey({
      columns: [table.tenantId, table.postedBy],
      foreignColumns: [partyStaff.tenantId, partyStaff.partyId],
    }),
    index().on(table.tenantId, table.orderId),
    foreignKey({
      columns: [table.tenantId, table.terminalId],
      foreignColumns: [tenantTerminals.tenantId, tenantTerminals.id],
    }),
    foreignKey({
      columns: [table.tenantId, table.requestedOrderId],
      foreignColumns: [posOrders.tenantId, posOrders.id],
    }),
    foreignKey({ columns: [table.tenantId, table.splitFromLineId], foreignColumns: [table.tenantId, table.id] }),
    foreignKey({
      columns: [table.tenantId, table.voidedBy],
      foreignColumns: [partyStaff.tenantId, partyStaff.partyId],
    }),
    check("pos_order_lines_status", sql`${table.status} in ('active', 'void')`),
    check(
      "pos_order_lines_void",
      sql`num_nulls(${table.voidReason}, ${table.voidedBy}, ${table.voidedAt}) = case ${table.status} when 'void' then 0 else 3 end`,
    ),
    check(
      "pos_order_lines_quantity",
      sql`${table.quantity} > 0 or (${table.quantity} = 0 and ${table.splitFromLineId} is not null)`,
    ),
    check(
      "pos_order_lines_amounts",
      sql`${table.standardPrice} >= 0 and ${table.unitPrice} >= 0 and ${table.net} >= 0`,
    ),
  ],
);

export const posOrderLineModifiers = pgTable(
  "pos_order_line_modifiers",
  {
    tenantId: tenantId(),
    lineId: uuid().notNull(),
    position: integer().notNull(),
    choiceId: uuid().notNull(),
    skuId: uuid().notNull(),
    taxClassId: uuid().notNull(),
    standardPrice: bigint({ mode: "number" }).notNull(),
    unitPrice: bigint({ mode: "number" }).notNull(),
    priceRowId: uuid().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.lineId, table.position] }),
    foreignKey({
      columns: [table.tenantId, table.lineId],
      foreignColumns: [posOrderLines.tenantId, posOrderLines.id],
    }),
    foreignKey({
      columns: [table.tenantId, table.choiceId],
      foreignColumns: [posModifierChoices.tenantId, posModifierChoices.id],
    }),
    foreignKey({ columns: [table.tenantId, table.skuId], foreignColumns: [posSkus.tenantId, posSkus.id] }),
    foreignKey({
      columns: [table.tenantId, table.taxClassId],
      foreignColumns: [posTaxClasses.tenantId, posTaxClasses.id],
    }),
    foreignKey({
      columns: [table.tenantId, table.priceRowId],
      foreignColumns: [posPriceRows.tenantId, posPriceRows.id],
    }),
    check("pos_order_line_modifiers_amounts", sql`${table.standardPrice} >= 0 and ${table.unitPrice} >= 0`),
  ],
);

export const posTenderTypes = pgTable(
  "pos_tender_types",
  {
    tenantId: tenantId(),
    id: uuid().notNull(),
    key: text().notNull(),
    name: text().notNull(),
    kind: text({ enum: ["cash", "card", "e_wallet", "bank", "custom"] }).notNull(),
    opensDrawer: boolean().notNull(),
    needsReference: boolean().notNull(),
    givesChange: boolean().notNull(),
    takesTips: boolean().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    unique().on(table.tenantId, table.key),
    check("pos_tender_types_kind", sql`${table.kind} in ('cash', 'card', 'e_wallet', 'bank', 'custom')`),
  ],
);

export const posPayments = pgTable(
  "pos_payments",
  {
    tenantId: tenantId(),
    id: uuid().notNull(),
    storeId: uuid().notNull(),
    terminalId: uuid().notNull(),
    shiftId: uuid().notNull(),
    kind: text({ enum: ["sale", "paid_in", "payout", "deposit"] }).notNull(),
    tenderTypeId: uuid().notNull(),
    amount: bigint({ mode: "number" }).notNull(),
    tendered: bigint({ mode: "number" }),
    change: bigint({ mode: "number" }),
    reference: text(),
    reason: text(),
    payeeCategory: text(),
    enteredBy: uuid().notNull(),
    occurredAt: timestamp({ withTimezone: true }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    foreignKey({ columns: [table.tenantId, table.storeId], foreignColumns: [tenantStores.tenantId, tenantStores.id] }),
    foreignKey({
      columns: [table.tenantId, table.terminalId],
      foreignColumns: [tenantTerminals.tenantId, tenantTerminals.id],
    }),
    foreignKey({ columns: [table.tenantId, table.shiftId], foreignColumns: [posShifts.tenantId, posShifts.id] }),
    foreignKey({
      columns: [table.tenantId, table.tenderTypeId],
      foreignColumns: [posTenderTypes.tenantId, posTenderTypes.id],
    }),
    foreignKey({
      columns: [table.tenantId, table.enteredBy],
      foreignColumns: [partyStaff.tenantId, partyStaff.partyId],
    }),
    index().on(table.tenantId, table.shiftId),
    check("pos_payments_kind", sql`${table.kind} in ('sale', 'paid_in', 'payout', 'deposit')`),
    check(
      "pos_payments_direction",
      sql`case when ${table.kind} = 'payout' then ${table.amount} < 0 else ${table.amount} > 0 end`,
    ),
    check(
      "pos_payments_fields",
      sql`case when ${table.kind} in ('sale', 'deposit')
        then num_nulls(${table.tendered}, ${table.change}) = 0 and ${table.change} >= 0
          and ${table.tendered} - ${table.change} = ${table.amount}
          and num_nulls(${table.reason}, ${table.payeeCategory}) = 2
        else num_nulls(${table.tendered}, ${table.change}) = 2
          and num_nulls(${table.reason}, ${table.payeeCategory}) = 0
      end`,
    ),
  ],
);

export const posAllocations = pgTable(
  "pos_allocations",
  {
    tenantId: tenantId(),
    paymentId: uuid().notNull(),
    orderId: uuid().notNull(),
    kind: text({ enum: ["charge", "tip"] }).notNull(),
    amount: bigint({ mode: "number" }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.paymentId, table.orderId, table.kind] }),
    foreignKey({
      columns: [table.tenantId, table.paymentId],
      foreignColumns: [posPayments.tenantId, posPayments.id],
    }),
    foreignKey({ columns: [table.tenantId, table.orderId], foreignColumns: [posOrders.tenantId, posOrders.id] }),
    index().on(table.tenantId, table.orderId),
    check("pos_allocations_kind", sql`${table.kind} in ('charge', 'tip')`),
    check("pos_allocations_amount", sql`${table.amount} > 0`),
  ],
);

// -----
// A balance the holder can spend later; null holder means the bearer of the
// code. The balance is the sum of its movements.
// -----
export const posStoreCredits = pgTable(
  "pos_store_credits",
  {
    tenantId: tenantId(),
    id: uuid().notNull(),
    code: text().notNull(),
    holderId: uuid(),
    source: text({ enum: ["overpayment"] }).notNull(),
    issuedAt: timestamp({ withTimezone: true }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    unique().on(table.tenantId, table.code),
    foreignKey({
      columns: [table.tenantId, table.holderId],
      foreignColumns: [partyCustomers.tenantId, partyCustomers.partyId],
    }),
    check("pos_store_credits_source", sql`${table.source} = 'overpayment'`),
  ],
);

export const posStoreCreditMovements = pgTable(
  "pos_store_credit_movements",
  {
    tenantId: tenantId(),
    id: uuid().notNull(),
    storeCreditId: uuid().notNull(),
    paymentId: uuid(),
    kind: text({ enum: ["issue"] }).notNull(),
    amount: bigint({ mode: "number" }).notNull(),
    occurredAt: timestamp({ withTimezone: true }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    foreignKey({
      columns: [table.tenantId, table.storeCreditId],
      foreignColumns: [posStoreCredits.tenantId, posStoreCredits.id],
    }),
    foreignKey({
      columns: [table.tenantId, table.paymentId],
      foreignColumns: [posPayments.tenantId, posPayments.id],
    }),
    index().on(table.tenantId, table.storeCreditId),
    index().on(table.tenantId, table.paymentId),
    check("pos_store_credit_movements_issue", sql`${table.kind} = 'issue' and ${table.amount} > 0`),
  ],
);

// -----
// Every command a terminal has sent from its queue, with the answer it got.
// The command ID is what makes a resend change nothing.
// -----
export const posSyncActions = pgTable(
  "pos_sync_actions",
  {
    tenantId: tenantId(),
    commandId: uuid().notNull(),
    storeId: uuid().notNull(),
    terminalId: uuid().notNull(),
    // -----
    // As the device named it: a refused command may name no staff member.
    // -----
    staffId: uuid().notNull(),
    type: text().notNull(),
    command: jsonb().$type<CommandAnswer>().notNull(),
    occurredAt: timestamp({ withTimezone: true }).notNull(),
    receivedAt: timestamp({ withTimezone: true }).notNull(),
    outcome: text({ enum: ["sent", "refused"] }).notNull(),
    code: text(),
    flags: text().array().notNull(),
    resolvedBy: uuid(),
    resolvedAt: timestamp({ withTimezone: true }),
    resolutionNote: text(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.commandId] }),
    foreignKey({ columns: [table.tenantId, table.storeId], foreignColumns: [tenantStores.tenantId, tenantStores.id] }),
    foreignKey({
      columns: [table.tenantId, table.terminalId],
      foreignColumns: [tenantTerminals.tenantId, tenantTerminals.id],
    }),
    foreignKey({
      columns: [table.tenantId, table.resolvedBy],
      foreignColumns: [partyStaff.tenantId, partyStaff.partyId],
    }),
    index("pos_sync_actions_open")
      .on(table.tenantId, table.storeId)
      .where(sql`${table.resolvedAt} is null and (${table.outcome} = 'refused' or cardinality(${table.flags}) > 0)`),
    check("pos_sync_actions_outcome", sql`(${table.outcome} = 'refused') = (${table.code} is not null)`),
    check(
      "pos_sync_actions_resolution",
      sql`num_nulls(${table.resolvedBy}, ${table.resolvedAt}, ${table.resolutionNote}) in (0, 3)`,
    ),
  ],
);
