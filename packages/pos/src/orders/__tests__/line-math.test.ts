import { describe, expect, it } from "vitest";

import { lineNet, orderTotal, splitLine } from "../line-math.ts";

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

  it("adds the nets of an order's lines into its total, leaving void lines out", () => {
    const lines = [
      { net: 40785, status: "active" },
      { net: 999, status: "void" },
      { net: 12345, status: "active" },
    ] as const;
    expect(orderTotal(lines)).toBe(53130);
  });
});

describe("splitting a line", () => {
  it.each([
    [3, 3000, { quantity: 1 }, [2, 2000], [1, 1000]],
    [3, 1000, { quantity: 1 }, [2, 666], [1, 334]],
    [1, 25000, { amount: 10000 }, [1, 15000], [0, 10000]],
    [0, 500, { amount: 1 }, [0, 499], [0, 1]],
  ])("of %i for %i by %j gives shares that sum to it", (quantity, net, part, kept, taken) => {
    expect(splitLine({ quantity, net }, part)).toEqual(
      [kept, taken].map(([shareQuantity, shareNet]) => ({ quantity: shareQuantity, net: shareNet })),
    );
  });

  it.each([{ quantity: 3 }, { quantity: 4 }, { amount: 3000 }])(
    "by %j leaves nothing behind, so is refused",
    (part) => {
      expect(splitLine({ quantity: 3, net: 3000 }, part)).toBeNull();
    },
  );
});
