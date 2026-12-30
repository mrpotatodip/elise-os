import { describe, expect, it } from "vitest";

import { splitUnallocatable } from "../unallocated.ts";

const charge = (orderId: string, amount: number) => ({ orderId, kind: "charge" as const, amount });
const tip = (orderId: string, amount: number) => ({ orderId, kind: "tip" as const, amount });

describe("money taken offline", () => {
  it("is allocated as far as each order is still due, and the rest is credit to its customer", () => {
    const orders = new Map([
      ["open", { due: 400, holderId: "ana" }],
      ["paid", { due: null, holderId: "ana" }],
      ["walk-in", { due: null, holderId: null }],
    ]);
    const taken = [charge("open", 1000), tip("open", 50), charge("paid", 300), tip("paid", 20), charge("walk-in", 70)];
    expect(splitUnallocatable(taken, orders)).toEqual({
      kept: [charge("open", 400), tip("open", 50)],
      credits: [
        { holderId: "ana", amount: 920 },
        { holderId: null, amount: 70 },
      ],
    });
  });

  it("goes to the bearer for an order the server does not have", () => {
    expect(splitUnallocatable([charge("lost", 500)], new Map())).toEqual({
      kept: [],
      credits: [{ holderId: null, amount: 500 }],
    });
  });

  it("leaves no credit when every order can take it", () => {
    const orders = new Map([["open", { due: 500, holderId: null }]]);
    expect(splitUnallocatable([charge("open", 500)], orders)).toEqual({ kept: [charge("open", 500)], credits: [] });
  });
});
