import { parseBusinessDate, parseId, parseInstant, parseLocalTime, parseTimeZone } from "@repo/core";

import type { BusinessDate, Id, MinorUnits } from "@repo/core";

import type { Bundle, PriceData, PriceList, PriceRow, Sale, Sku } from "../catalogue-types.ts";

export const id = <Entity extends string>(serial: number): Id<Entity> =>
  parseId<Entity>(`0190f3a2-7c4e-7b1a-9c2d-${String(serial).padStart(12, "0")}`);

export const date = (text: string): BusinessDate => parseBusinessDate(text);

export const store = id<"Store">(1);
export const otherStore = id<"Store">(2);
export const member = id<"CustomerGroup">(10);
export const staff = id<"CustomerGroup">(11);
export const counter = id<"Channel">(20);
export const takeout = id<"Channel">(21);

export const greenFee18 = id<"Sku">(100);
export const greenFee9 = id<"Sku">(101);
export const cart18 = id<"Sku">(102);
export const caddie18 = id<"Sku">(103);
export const usersFee = id<"Sku">(104);
export const round27 = id<"Sku">(105);
export const package18 = id<"Sku">(106);
export const towel = id<"Sku">(107);
export const openFood = id<"Sku">(108);
export const retiredShirt = id<"Sku">(109);
export const newCap = id<"Sku">(110);

export const standardList = id<"PriceList">(200);

const sku = (skuId: Id<"Sku">, overrides: Partial<Sku> = {}): Sku => ({
  id: skuId,
  productId: id<"Product">(900),
  code: `SKU-${skuId.slice(-3)}`,
  variant: "",
  taxClassId: id<"TaxClass">(800),
  discountable: true,
  soldAlone: true,
  openPrice: false,
  customerRule: "none",
  archived: false,
  ...overrides,
});

export const allDays: PriceList["days"] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun", "holiday"];

export const list = (listId: Id<"PriceList">, overrides: Partial<PriceList> = {}): PriceList => ({
  id: listId,
  standard: false,
  priority: 10,
  active: true,
  archived: false,
  validFrom: null,
  validTo: null,
  days: allDays,
  window: null,
  storeIds: null,
  createdAt: parseInstant(Date.parse("2026-12-01T00:00:00Z")),
  ...overrides,
});

let rowSerial = 300;
export const row = (
  priceListId: Id<"PriceList">,
  skuId: Id<"Sku">,
  price: MinorUnits,
  overrides: Partial<PriceRow> = {},
): PriceRow => {
  rowSerial += 1;
  return {
    id: id<"PriceRow">(rowSerial),
    priceListId,
    skuId,
    price,
    effectiveFrom: date("2026-01-01"),
    customerGroupId: null,
    channelId: null,
    ...overrides,
  };
};

export const golfBundles: ReadonlyMap<Id<"Sku">, Bundle> = new Map([
  [
    round27,
    {
      skuId: round27,
      allOrNothing: true,
      components: [
        { skuId: greenFee18, quantity: 1, pricing: "share" },
        { skuId: greenFee9, quantity: 1, pricing: "share" },
      ],
    },
  ],
  [
    package18,
    {
      skuId: package18,
      allOrNothing: false,
      components: [
        { skuId: greenFee18, quantity: 1, pricing: "share" },
        { skuId: cart18, quantity: 1, pricing: "share" },
        { skuId: caddie18, quantity: 1, pricing: "fixed" },
        { skuId: usersFee, quantity: 1, pricing: "share" },
      ],
    },
  ],
]);

export const standardRows: readonly PriceRow[] = [
  row(standardList, greenFee18, 300000),
  row(standardList, greenFee9, 180000),
  row(standardList, cart18, 120000),
  row(standardList, caddie18, 50000),
  row(standardList, usersFee, 30000),
  row(standardList, round27, 420000),
  row(standardList, package18, 400000),
  row(standardList, towel, 35000),
  row(standardList, retiredShirt, 99000),
];

export const golfData = (lists: readonly PriceList[] = [], rows: readonly PriceRow[] = []): PriceData => ({
  version: 7,
  skus: new Map(
    [
      sku(greenFee18, { variant: "18 holes" }),
      sku(greenFee9, { variant: "9 holes" }),
      sku(cart18, { variant: "18 holes" }),
      sku(caddie18, { variant: "18 holes", discountable: false }),
      sku(usersFee),
      sku(round27, { variant: "27 holes" }),
      sku(package18),
      sku(towel),
      sku(openFood, { openPrice: true }),
      sku(retiredShirt, { archived: true }),
      sku(newCap),
    ].map((entry) => [entry.id, entry]),
  ),
  bundles: golfBundles,
  lists: [list(standardList, { standard: true, priority: 0 }), ...lists],
  rows: [...standardRows, ...rows],
  holidays: new Set([date("2027-04-01")]),
});

export const manilaClock = { timezone: parseTimeZone("Asia/Manila"), dayCutoff: parseLocalTime(240) };

export const saleAt = (
  skuId: Id<"Sku">,
  utc: string,
  dimensions: Partial<Pick<Sale, "customerGroupId" | "channelId" | "storeId">> = {},
): Sale => ({
  skuId,
  storeId: store,
  clock: manilaClock,
  at: parseInstant(Date.parse(utc)),
  customerGroupId: null,
  channelId: null,
  ...dimensions,
});
