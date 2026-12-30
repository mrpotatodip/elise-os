import type { BusinessDate, Id, Instant, LocalTime, MinorUnits, StoreClock, Weekday } from "@repo/core";

export type PriceDay = Weekday | "holiday";

export const PRICE_DAYS: readonly PriceDay[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun", "holiday"];

export type CustomerRule = "none" | "any" | "person";

export type Sku = {
  readonly id: Id<"Sku">;
  readonly productId: Id<"Product">;
  readonly code: string;
  readonly variant: string;
  readonly taxClassId: Id<"TaxClass">;
  readonly discountable: boolean;
  readonly soldAlone: boolean;
  readonly openPrice: boolean;
  readonly customerRule: CustomerRule;
  readonly archived: boolean;
};

export type BundleComponent = {
  readonly skuId: Id<"Sku">;
  readonly quantity: number;
  readonly pricing: "fixed" | "share";
};

export type Bundle = {
  readonly skuId: Id<"Sku">;
  readonly allOrNothing: boolean;
  readonly components: readonly BundleComponent[];
};

export type TimeWindow = {
  readonly start: LocalTime;
  readonly end: LocalTime;
};

export type PriceList = {
  readonly id: Id<"PriceList">;
  readonly standard: boolean;
  readonly priority: number;
  readonly active: boolean;
  readonly archived: boolean;
  readonly validFrom: BusinessDate | null;
  readonly validTo: BusinessDate | null;
  readonly days: readonly PriceDay[];
  readonly window: TimeWindow | null;
  readonly storeIds: readonly Id<"Store">[] | null;
  readonly createdAt: Instant;
};

export type PriceRow = {
  readonly id: Id<"PriceRow">;
  readonly priceListId: Id<"PriceList">;
  readonly skuId: Id<"Sku">;
  readonly price: MinorUnits;
  readonly effectiveFrom: BusinessDate;
  readonly customerGroupId: Id<"CustomerGroup"> | null;
  readonly channelId: Id<"Channel"> | null;
};

export type PriceData = {
  readonly version: number;
  readonly skus: ReadonlyMap<Id<"Sku">, Sku>;
  readonly bundles: ReadonlyMap<Id<"Sku">, Bundle>;
  readonly lists: readonly PriceList[];
  readonly rows: readonly PriceRow[];
  readonly holidays: ReadonlySet<BusinessDate>;
};

export type Sale = {
  readonly skuId: Id<"Sku">;
  readonly storeId: Id<"Store">;
  readonly clock: StoreClock;
  readonly at: Instant;
  readonly customerGroupId: Id<"CustomerGroup"> | null;
  readonly channelId: Id<"Channel"> | null;
};

export type ResolvedPrice = {
  readonly unitPrice: MinorUnits;
  readonly priceRowId: Id<"PriceRow">;
  readonly priceListId: Id<"PriceList">;
  readonly standardPrice: MinorUnits;
  readonly standardRowId: Id<"PriceRow">;
  readonly priceDataVersion: number;
};

export type PriceRefusal = {
  readonly refused: "no_standard_price" | "sku_archived" | "open_price_needs_amount" | "unknown_sku";
  readonly skuId: Id<"Sku">;
};

export type BundleLine = {
  readonly skuId: Id<"Sku">;
  readonly quantity: number;
  readonly pricing: "fixed" | "share";
  readonly amount: MinorUnits;
  readonly standardPrice: MinorUnits;
  // -----
  // A share part's unit price is rounded down: `amount` is what was charged.
  // -----
  readonly unitPrice: MinorUnits;
  readonly priceRowId: Id<"PriceRow">;
};

export type ResolvedBundle = {
  readonly bundle: ResolvedPrice;
  readonly lines: readonly BundleLine[];
};

export type BundleRefusal =
  | PriceRefusal
  | {
      readonly refused: "not_a_bundle" | "bundle_below_fixed_parts" | "bundle_has_no_share_weight";
      readonly skuId: Id<"Sku">;
    };
