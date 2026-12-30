import { describe, expect, it } from "vitest";

import type { Bundle, PriceRow } from "../catalogue-types.ts";
import { checkBundle, findPriceRowTie } from "../check-setup.ts";
import {
  caddie18,
  date,
  golfBundles,
  golfData,
  greenFee18,
  greenFee9,
  id,
  member,
  newCap,
  package18,
  round27,
  row,
  staff,
  standardList,
  takeout,
  towel,
} from "./golf-fixture.ts";

const promo = id<"PriceList">(201);
const memberRow = row(promo, greenFee18, 240000, { customerGroupId: member });
const takeoutRow = row(promo, greenFee18, 250000, { channelId: takeout });

describe("findPriceRowTie", () => {
  it("finds a member row and a takeout row that would tie for a member's takeout", () => {
    expect(findPriceRowTie(takeoutRow, [memberRow])).toBe(memberRow);
  });

  it.each<{ when: string; existing: readonly PriceRow[] }>([
    {
      when: "a member-and-takeout row settles it",
      existing: [memberRow, row(promo, greenFee18, 230000, { customerGroupId: member, channelId: takeout })],
    },
    {
      when: "the groups differ, so no sale matches both",
      existing: [row(promo, greenFee18, 1, { customerGroupId: staff, channelId: takeout })],
    },
    { when: "the other row covers it", existing: [row(promo, greenFee18, 1)] },
    {
      when: "it replaces a row with the same dimensions",
      existing: [row(promo, greenFee18, 1, { channelId: takeout })],
    },
    {
      when: "the other row is in another list",
      existing: [row(standardList, greenFee18, 1, { customerGroupId: member })],
    },
  ])("accepts the takeout row when $when", ({ existing }) => {
    expect(findPriceRowTie(takeoutRow, existing)).toBeNull();
  });
});

const today = date("2027-01-06");

const bundleOf = (components: Bundle["components"]): Bundle => ({
  skuId: package18,
  allOrNothing: false,
  components,
});

describe("checkBundle", () => {
  it("accepts the golf package", () => {
    const golfPackage = golfBundles.get(package18);
    expect(golfPackage === undefined ? ["missing fixture"] : checkBundle(golfPackage, golfData(), today)).toEqual([]);
  });

  it.each<{ problem: string; bundle: Bundle }>([
    { problem: "contains_a_bundle", bundle: bundleOf([{ skuId: round27, quantity: 1, pricing: "share" }]) },
    { problem: "no_share_component", bundle: bundleOf([{ skuId: caddie18, quantity: 1, pricing: "fixed" }]) },
    {
      problem: "below_fixed_parts",
      bundle: bundleOf([
        { skuId: caddie18, quantity: 9, pricing: "fixed" },
        { skuId: towel, quantity: 1, pricing: "share" },
      ]),
    },
    { problem: "missing_standard_price", bundle: bundleOf([{ skuId: newCap, quantity: 1, pricing: "share" }]) },
  ])("refuses a bundle with $problem", ({ problem, bundle }) => {
    expect(checkBundle(bundle, golfData(), today)).toContain(problem);
  });

  it.each<{ when: string; bundle: Bundle }>([
    { when: "it contains itself", bundle: bundleOf([{ skuId: package18, quantity: 1, pricing: "share" }]) },
    {
      when: "it is a part of another bundle",
      bundle: { skuId: greenFee9, allOrNothing: false, components: [{ skuId: towel, quantity: 1, pricing: "share" }] },
    },
  ])("refuses a bundle inside a bundle, when $when", ({ bundle }) => {
    const data = { ...golfData(), bundles: new Map([...golfBundles].filter(([skuId]) => skuId === round27)) };
    expect(checkBundle(bundle, data, today)).toContain("contains_a_bundle");
  });

  it("refuses a bundle whose share weights are all zero", () => {
    const data = golfData([], [row(standardList, towel, 0, { effectiveFrom: date("2027-01-01") })]);
    const bundle = bundleOf([{ skuId: towel, quantity: 1, pricing: "share" }]);
    expect(checkBundle(bundle, data, today)).toEqual(["share_weights_all_zero"]);
  });
});
