import type { RoundFeeType, TerminalCopy } from "@repo/contracts";
import { describe, expect, it } from "vitest";

import { WEB_MODULES } from "#/wiring";

import type { QueueEntry } from "../schemas/terminal-queue.ts";
import { addQuestion } from "../utils/terminal-view.ts";
import { fakeApi } from "./fake-api.ts";
import { withPaidPassport } from "./fake-copy.ts";

const id = (suffix: string) => `01900000-0000-7000-8000-0000000000${suffix}`;

const GREEN_9 = id("b1");
const GREEN_18 = id("b2");
const CART = id("b3");
const TOWEL = id("b4");
const ROUND_BUNDLE = id("b5");
const TWO_GREENS = id("b6");
const SENT = id("e1");

const FEES: { skuId: string; chargeType: RoundFeeType }[] = [
  { skuId: GREEN_9, chargeType: "green" },
  { skuId: GREEN_18, chargeType: "green" },
  { skuId: CART, chargeType: "cart" },
];
const BUNDLES = new Map([
  [ROUND_BUNDLE, [GREEN_18, CART, TOWEL]],
  [TWO_GREENS, [GREEN_9, GREEN_18]],
]);

const ONE = "Green fee is already on this round. Add it again?";
const BOTH = "Green fee and Cart fee are already on this round. Add it again?";

const paid = withPaidPassport(fakeApi().data.copy);

// -----
// A passport whose linked order is unpaid. `sent` are fee lines of the round the
// terminal does not hold, as on a linked order already paid.
// -----
const copyWith = (sent: readonly RoundFeeType[]): TerminalCopy => {
  const golf = paid.golf;
  if (golf === null) throw new Error("No golf part");
  const roundLines = sent.map((chargeType) => ({ lineId: SENT, chargeType }));
  const passports = golf.passports.map((passport) => ({ ...passport, roundLines }));
  const feeSkus = FEES;
  const feeSkuIds = FEES.map((fee) => fee.skuId);
  const bundles = [...BUNDLES].map(([skuId, parts]) => ({
    skuId,
    allOrNothing: false,
    components: parts.map((part) => ({ skuId: part, quantity: 1, pricing: "share" as const })),
  }));
  return { ...paid, golf: { ...golf, passports, feeSkus, feeSkuIds }, catalogue: { ...paid.catalogue, bundles } };
};

type Body = { readonly id: string; readonly [field: string]: string | number | null | readonly object[] };

const linked = paid.openOrders.find((order) => order.linkedOrderId !== null);
const passportOrder = linked?.linkedOrderId ?? "";

type Fields = { readonly orderId: string | undefined; readonly lineId?: string; readonly body?: Body };

const queued = (type: string, fields: Fields): QueueEntry => {
  const command = { commandId: id("f0"), staffId: id("0a"), at: "2027-01-15T02:00:00.000Z", type, ...fields };
  return { command, label: type, status: "waiting", code: null, flags: [], inCopy: false, seen: false };
};
const line = (lineId: string, skuId: string) => ({ id: lineId, skuId, quantity: 1, net: 100 });
const single = (skuId: string) => {
  const body = { ...line(id("a1"), skuId), priceDataVersion: 1, unitPrice: 100, modifiers: [] };
  return queued("order.add_line", { orderId: linked?.id, body });
};
const bundle = (skuId: string) => {
  const parts = BUNDLES.get(skuId) ?? [];
  const lines = parts.map((part, index) => line(id(`c${index}`), part));
  return queued("order.sell_bundle", { orderId: linked?.id, body: { id: id("a2"), skuId, quantity: 1, lines } });
};

const ask = (skuId: string, queue: readonly QueueEntry[] = [], sent: readonly RoundFeeType[] = []) =>
  addQuestion({ copy: copyWith(sent), queue, modules: WEB_MODULES }, passportOrder, skuId);

describe("the question before a fee is charged twice", () => {
  it.each([
    ["a single fee after a bundle that holds it", CART, [bundle(ROUND_BUNDLE)], ONE.replace("Green", "Cart")],
    ["a bundle after a single fee it holds", ROUND_BUNDLE, [single(CART)], ONE.replace("Green", "Cart")],
    ["the same bundle twice, naming each fee", ROUND_BUNDLE, [bundle(ROUND_BUNDLE)], BOTH],
    ["another SKU of the same charge type", GREEN_18, [single(GREEN_9)], ONE],
  ])("is asked for %s", (_name, skuId, queue, question) => {
    expect(ask(skuId, queue)).toBe(question);
  });

  it("counts a sent line the terminal no longer holds", () => {
    expect(ask(GREEN_9, [], ["green"])).toBe(ONE);
  });

  it.each([
    ["a bundle of two green fees on a round with none", TWO_GREENS, []],
    ["an item that is no fee", TOWEL, [bundle(ROUND_BUNDLE)]],
    [
      "a fee voided offline",
      CART,
      [single(CART), queued("order.void_line", { orderId: linked?.id, lineId: id("a1") })],
    ],
    ["a fee of an order voided offline", CART, [single(CART), queued("order.void", { orderId: linked?.id })]],
  ])("is not asked for %s", (_name, skuId, queue) => {
    expect(ask(skuId, queue)).toBeNull();
  });

  it("is not asked on an order with no passport", () => {
    const copy = copyWith(["green"]);
    const orderId = id("d1");
    const body = { id: orderId, number: "FD1-00009", customerId: null, externalId: null };
    const opened = queued("order.open", { orderId: undefined, body });
    expect(addQuestion({ copy, queue: [opened], modules: WEB_MODULES }, orderId, GREEN_9)).toBeNull();
  });

  it("is not asked with golf off", () => {
    const copy = { ...copyWith(["green"]), golf: null };
    expect(addQuestion({ copy, queue: [], modules: WEB_MODULES }, passportOrder, GREEN_9)).toBeNull();
  });
});
