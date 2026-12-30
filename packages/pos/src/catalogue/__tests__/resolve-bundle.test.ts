import { describe, expect, it } from "vitest";

import { resolveBundle } from "../resolve-bundle.ts";
import {
  caddie18,
  cart18,
  date,
  golfData,
  greenFee18,
  greenFee9,
  member,
  package18,
  round27,
  row,
  saleAt,
  standardList,
  towel,
  usersFee,
} from "./golf-fixture.ts";

const wednesday10am = "2027-01-06T02:00:00Z";

const amounts = (result: ReturnType<typeof resolveBundle>) =>
  "refused" in result ? result : result.lines.map((line) => [line.skuId, line.pricing, line.amount]);

describe("resolveBundle", () => {
  it("splits 27 holes across 18 and 9 by their standard prices", () => {
    expect(amounts(resolveBundle(saleAt(round27, wednesday10am), golfData()))).toEqual([
      [greenFee18, "share", 262500],
      [greenFee9, "share", 157500],
    ]);
  });

  it("charges the caddie fee in full and splits the rest, the last share taking the remainder", () => {
    expect(amounts(resolveBundle(saleAt(package18, wednesday10am), golfData()))).toEqual([
      [greenFee18, "share", 233333],
      [cart18, "share", 93333],
      [caddie18, "fixed", 50000],
      [usersFee, "share", 23334],
    ]);
  });

  it("passes a raised caddie fee through and takes it from the share components", () => {
    const data = golfData([], [row(standardList, caddie18, 60000, { effectiveFrom: date("2027-01-01") })]);
    expect(amounts(resolveBundle(saleAt(package18, wednesday10am), data))).toEqual([
      [greenFee18, "share", 226666],
      [cart18, "share", 90666],
      [caddie18, "fixed", 60000],
      [usersFee, "share", 22668],
    ]);
  });

  it("weights shares by catch-all standard prices, not the customer group's rows", () => {
    const data = golfData([], [row(standardList, greenFee9, 20000, { customerGroupId: member })]);
    expect(amounts(resolveBundle(saleAt(round27, wednesday10am, { customerGroupId: member }), data))).toEqual([
      [greenFee18, "share", 262500],
      [greenFee9, "share", 157500],
    ]);
  });

  it("refuses a sale when a price change puts the bundle below its fixed parts", () => {
    const data = golfData([], [row(standardList, caddie18, 450000, { effectiveFrom: date("2027-01-01") })]);
    expect(resolveBundle(saleAt(package18, wednesday10am), data)).toEqual({
      refused: "bundle_below_fixed_parts",
      skuId: package18,
    });
  });

  it("says what each component was priced by: a fixed one by its own row, a share by the bundle's", () => {
    const data = golfData();
    const resolved = resolveBundle(saleAt(package18, wednesday10am), data);
    const rowOf = (skuId: typeof package18) => data.rows.find((entry) => entry.skuId === skuId)?.id;
    expect(
      "refused" in resolved
        ? resolved
        : resolved.lines.map((line) => [line.standardPrice, line.unitPrice, line.priceRowId]),
    ).toEqual([
      [300000, 233333, rowOf(package18)],
      [120000, 93333, rowOf(package18)],
      [50000, 50000, rowOf(caddie18)],
      [30000, 23334, rowOf(package18)],
    ]);
  });

  it.each([
    ["fixed", caddie18],
    ["share", greenFee18],
  ])("refuses a sale with an archived %s component", (_, skuId) => {
    const data = golfData();
    const sku = data.skus.get(skuId);
    const skus = new Map(data.skus);
    if (sku !== undefined) skus.set(skuId, { ...sku, archived: true });
    expect(resolveBundle(saleAt(package18, wednesday10am), { ...data, skus })).toEqual({
      refused: "sku_archived",
      skuId,
    });
  });

  it("refuses a SKU that is not a bundle", () => {
    expect(resolveBundle(saleAt(towel, wednesday10am), golfData())).toEqual({ refused: "not_a_bundle", skuId: towel });
  });
});
