import { describe, expect, it } from "vitest";

import { lineNet, orderTotal } from "../line-math.ts";

describe("line math", () => {
  it.each([
    [12345, [], 1, 12345],
    [12345, [], 3, 37035],
    [12345, [1000, 250], 3, 40785],
    [0, [5000], 2, 10000],
  ])("is (price %i + modifiers %j) × quantity %i", (unitPrice, modifierPrices, quantity, net) => {
    expect(lineNet(unitPrice, modifierPrices, quantity)).toBe(net);
  });

  it("refuses an amount it cannot keep exact", () => {
    expect(() => lineNet(Number.MAX_SAFE_INTEGER, [], 2)).toThrow(RangeError);
  });

  it("adds the nets of an order's lines into its total", () => {
    expect(orderTotal([{ net: 40785 }, { net: 12345 }])).toBe(53130);
  });
});
