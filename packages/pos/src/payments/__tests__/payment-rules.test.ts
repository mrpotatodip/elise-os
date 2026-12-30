import { describe, expect, it } from "vitest";

import { checkSale, settleOrder, type SaleDraft } from "../payment-rules.ts";

const CASH = { needsReference: false, givesChange: true, takesTips: true };
const CARD = { needsReference: true, givesChange: false, takesTips: false };

const sale = (extra: Partial<SaleDraft> = {}): SaleDraft => ({
  tender: CASH,
  amount: 1000,
  tendered: null,
  reference: null,
  allocations: [{ orderId: "a", kind: "charge", amount: 1000 }],
  ...extra,
});

describe("a sale payment", () => {
  it("has an amount equal to its allocations, or is refused", () => {
    const allocations = [
      { orderId: "a", kind: "charge", amount: 600 },
      { orderId: "a", kind: "tip", amount: 100 },
      { orderId: "b", kind: "charge", amount: 300 },
    ] as const;
    expect(checkSale(sale({ allocations }))).toEqual({ refusal: null, tendered: 1000, change: 0 });
    expect(checkSale(sale({ allocations, amount: 1001 }))).toEqual({ refusal: "unbalanced" });
    expect(checkSale(sale({ allocations: [] }))).toEqual({ refusal: "unbalanced" });
  });

  it("names an order once per kind", () => {
    const half = { orderId: "a", kind: "charge", amount: 500 } as const;
    expect(checkSale(sale({ allocations: [half, half] }))).toEqual({ refusal: "allocation_repeated" });
  });

  it("gives change from what was tendered, only on a tender that gives change", () => {
    expect(checkSale(sale({ tendered: 1500 }))).toEqual({ refusal: null, tendered: 1500, change: 500 });
    expect(checkSale(sale({ tendered: 999 }))).toEqual({ refusal: "tendered_short" });
    const card = { tender: CARD, reference: "A1" };
    expect(checkSale(sale({ ...card, tendered: 1000 }))).toEqual({ refusal: null, tendered: 1000, change: 0 });
    expect(checkSale(sale({ ...card, tendered: 1500 }))).toEqual({ refusal: "no_change_given" });
  });

  it("needs a reference and takes a tip only as its tender says", () => {
    expect(checkSale(sale({ tender: CARD }))).toEqual({ refusal: "reference_required" });
    const tip = [{ orderId: "a", kind: "tip", amount: 1000 }] as const;
    expect(checkSale(sale({ tender: CARD, reference: "A1", allocations: tip }))).toEqual({
      refusal: "tips_not_taken",
    });
  });
});

describe("an order's charges", () => {
  it("leave it open below its total, pay it at the total, and never pass it", () => {
    expect(settleOrder(1000, 0, 400)).toBe("open");
    expect(settleOrder(1000, 400, 600)).toBe("paid");
    expect(settleOrder(1000, 400, 601)).toBe("over");
    expect(settleOrder(0, 0, 0)).toBe("open");
  });
});
