import { parseInstant, parseLocalTime } from "@repo/core";
import { describe, expect, it } from "vitest";

import { resolvePrice } from "../resolve-price.ts";
import {
  date,
  golfData,
  greenFee18,
  id,
  list,
  manilaClock,
  member,
  newCap,
  openFood,
  otherStore,
  retiredShirt,
  row,
  saleAt,
  standardList,
  takeout,
  towel,
} from "./golf-fixture.ts";

const wednesday10am = "2027-01-06T02:00:00Z";
const saturday10am = "2027-01-09T02:00:00Z";
const holidayThursday10am = "2027-04-01T02:00:00Z";

const weekendPromo = id<"PriceList">(201);
const weekdayList = id<"PriceList">(202);
const twilight = id<"PriceList">(203);

describe("resolvePrice", () => {
  it("charges the standard catch-all price when no other list applies", () => {
    expect(resolvePrice(saleAt(greenFee18, wednesday10am), golfData())).toMatchObject({
      unitPrice: 300000,
      standardPrice: 300000,
      priceListId: standardList,
      priceDataVersion: 7,
    });
  });

  it("charges a member the member row of the standard list", () => {
    const data = golfData([], [row(standardList, greenFee18, 250000, { customerGroupId: member })]);
    expect(resolvePrice(saleAt(greenFee18, wednesday10am, { customerGroupId: member }), data)).toMatchObject({
      unitPrice: 250000,
      standardPrice: 250000,
    });
  });

  it("lets a higher-priority all-groups promo beat a member row in a lower list", () => {
    const data = golfData(
      [list(weekendPromo, { priority: 10, days: ["sat", "sun"] })],
      [row(standardList, greenFee18, 200000, { customerGroupId: member }), row(weekendPromo, greenFee18, 260000)],
    );
    expect(resolvePrice(saleAt(greenFee18, saturday10am, { customerGroupId: member }), data)).toMatchObject({
      unitPrice: 260000,
      priceListId: weekendPromo,
      standardPrice: 200000,
    });
  });

  it.each([
    { when: "inactive", overrides: { active: false } },
    { when: "archived", overrides: { archived: true } },
    { when: "over", overrides: { validTo: date("2027-01-05") } },
    { when: "not started", overrides: { validFrom: date("2027-01-07") } },
    { when: "for another store", overrides: { storeIds: [otherStore] } },
    { when: "for other days", overrides: { days: ["sat", "sun"] as const } },
    { when: "outside its window", overrides: { window: { start: parseLocalTime(840), end: parseLocalTime(1080) } } },
  ])("skips a list that is $when", ({ overrides }) => {
    const data = golfData([list(weekendPromo, overrides)], [row(weekendPromo, greenFee18, 260000)]);
    expect(resolvePrice(saleAt(greenFee18, wednesday10am), data)).toMatchObject({ unitPrice: 300000 });
  });

  it("matches a holiday only to lists whose days include it, not its weekday", () => {
    const data = golfData(
      [
        list(weekdayList, { priority: 5, days: ["mon", "tue", "wed", "thu", "fri"] }),
        list(weekendPromo, { priority: 6, days: ["sat", "sun", "holiday"] }),
      ],
      [row(weekdayList, greenFee18, 280000), row(weekendPromo, greenFee18, 350000)],
    );
    expect(resolvePrice(saleAt(greenFee18, holidayThursday10am), data)).toMatchObject({ unitPrice: 350000 });
    expect(resolvePrice(saleAt(greenFee18, wednesday10am), data)).toMatchObject({ unitPrice: 280000 });
  });

  it("picks the newer list when two match at the same priority", () => {
    const older = list(weekendPromo, { createdAt: parseInstant(Date.parse("2026-11-01T00:00:00Z")) });
    const newer = list(weekdayList, { createdAt: parseInstant(Date.parse("2026-12-01T00:00:00Z")) });
    const data = golfData(
      [older, newer],
      [row(weekendPromo, greenFee18, 260000), row(weekdayList, greenFee18, 270000)],
    );
    expect(resolvePrice(saleAt(greenFee18, wednesday10am), data)).toMatchObject({ unitPrice: 270000 });
  });

  it("skips a list that has no row for the SKU", () => {
    const data = golfData([list(weekendPromo, { priority: 50 })], [row(weekendPromo, towel, 20000)]);
    expect(resolvePrice(saleAt(greenFee18, wednesday10am), data)).toMatchObject({ unitPrice: 300000 });
  });

  it("prefers the more specific row inside the chosen list", () => {
    const data = golfData(
      [list(weekendPromo)],
      [
        row(weekendPromo, greenFee18, 260000),
        row(weekendPromo, greenFee18, 240000, { customerGroupId: member }),
        row(weekendPromo, greenFee18, 230000, { customerGroupId: member, channelId: takeout }),
      ],
    );
    const sale = saleAt(greenFee18, wednesday10am, { customerGroupId: member, channelId: takeout });
    expect(resolvePrice(sale, data)).toMatchObject({ unitPrice: 230000 });
  });

  it.each([
    { local: "01:30 on 1 January, still business date 31 December", utc: "2026-12-31T17:30:00Z", price: 300000 },
    { local: "05:00 on 1 January", utc: "2026-12-31T21:00:00Z", price: 330000 },
  ])("applies a price change by business date: $local", ({ utc, price }) => {
    const data = golfData([], [row(standardList, greenFee18, 330000, { effectiveFrom: date("2027-01-01") })]);
    expect(resolvePrice(saleAt(greenFee18, utc), data)).toMatchObject({ unitPrice: price, standardPrice: price });
  });

  it.each([
    { local: "Friday 18:30", utc: "2027-01-08T10:30:00Z", cutoff: 240, price: 200000 },
    { local: "Saturday 01:00 with a 04:00 cut-off", utc: "2027-01-08T17:00:00Z", cutoff: 240, price: 200000 },
    { local: "Saturday 01:00 with a midnight cut-off", utc: "2027-01-08T17:00:00Z", cutoff: 0, price: 200000 },
    { local: "Saturday 18:30", utc: "2027-01-09T10:30:00Z", cutoff: 240, price: 300000 },
    { local: "Friday 01:00 with a midnight cut-off", utc: "2027-01-07T17:00:00Z", cutoff: 0, price: 300000 },
  ])("matches a Friday 18:00 to 02:00 window to the day it starts: $local", ({ utc, cutoff, price }) => {
    const data = golfData(
      [list(twilight, { days: ["fri"], window: { start: parseLocalTime(1080), end: parseLocalTime(120) } })],
      [row(twilight, greenFee18, 200000)],
    );
    const sale = { ...saleAt(greenFee18, utc), clock: { ...manilaClock, dayCutoff: parseLocalTime(cutoff) } };
    expect(resolvePrice(sale, data)).toMatchObject({ unitPrice: price });
  });

  it.each([
    { what: "an archived SKU", skuId: retiredShirt, refused: "sku_archived" },
    { what: "an open-price SKU", skuId: openFood, refused: "open_price_needs_amount" },
    { what: "an unknown SKU", skuId: id<"Sku">(999), refused: "unknown_sku" },
  ])("refuses $what", ({ skuId, refused }) => {
    expect(resolvePrice(saleAt(skuId, wednesday10am), golfData())).toEqual({ refused, skuId });
  });

  it("refuses a SKU whose first standard row starts later", () => {
    const data = golfData([], [row(standardList, newCap, 10000, { effectiveFrom: date("2027-02-01") })]);
    expect(resolvePrice(saleAt(newCap, wednesday10am), data)).toEqual({ refused: "no_standard_price", skuId: newCap });
  });
});
