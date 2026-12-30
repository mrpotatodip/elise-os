import { describe, expect, it } from "vitest";

import { expectedCash } from "../expected-cash.ts";

describe("expectedCash", () => {
  it("is the float plus cash sales, minus cash refunds, plus paid in, minus payouts", () => {
    const movements = { cashSales: 735000, cashRefunds: 50000, paidIn: 30000, payouts: 120000 };
    expect(expectedCash(200000, movements)).toBe(795000);
  });
});
