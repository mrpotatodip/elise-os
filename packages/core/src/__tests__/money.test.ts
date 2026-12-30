import { describe, expect, it } from "vitest";

import { splitByWeights } from "../money.ts";

describe("splitByWeights", () => {
  it.each([
    { total: 1000, weights: [1, 1, 1], shares: [333, 333, 334] },
    { total: -1000, weights: [1, 1, 1], shares: [-333, -333, -334] },
    { total: 350000, weights: [180000, 90000], shares: [233333, 116667] },
    { total: 1, weights: [1, 1, 1], shares: [0, 0, 1] },
    { total: 500, weights: [0, 1], shares: [0, 500] },
  ])("splits $total by $weights and gives the remainder to the last share", ({ total, weights, shares }) => {
    expect(splitByWeights(total, weights)).toEqual(shares);
  });

  it.each([
    { total: 10.5, weights: [1] },
    { total: 100, weights: [] },
    { total: 100, weights: [0, 0] },
    { total: 100, weights: [1, -1] },
    { total: 100, weights: [0.5, 1] },
  ])("refuses total $total with weights $weights", ({ total, weights }) => {
    expect(() => splitByWeights(total, weights)).toThrow(RangeError);
  });
});
