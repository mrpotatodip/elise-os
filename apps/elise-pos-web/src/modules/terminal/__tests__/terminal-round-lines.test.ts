import type { RoundFeeType, TerminalCopy } from "@repo/contracts";
import { describe, expect, it } from "vitest";

import { passportOf } from "#/modules/golf";
import { WEB_MODULES } from "#/wiring";

import type { QueueEntry } from "../schemas/terminal-queue.ts";
import { tillView } from "../utils/terminal-view.ts";
import { fakeApi } from "./fake-api.ts";
import { IDS, withPaidPassport } from "./fake-copy.ts";

const SENT = "01900000-0000-7000-8000-0000000000e1";
const QUEUED = "01900000-0000-7000-8000-0000000000e2";
const SPLIT = "01900000-0000-7000-8000-0000000000e3";

// -----
// A passport with a green fee already sent, and the same SKU sold again on its
// linked order while offline.
// -----
const roundLinesWith = (feeSkus: { skuId: string; chargeType: RoundFeeType }[], split = false) => {
  const paid = withPaidPassport(fakeApi().data.copy);
  const golf = paid.golf;
  if (golf === null) throw new Error("No golf part");
  const passports = golf.passports.map((passport) => ({
    ...passport,
    roundLines: [{ lineId: SENT, chargeType: "green" as const }],
  }));
  const copy: TerminalCopy = { ...paid, golf: { ...golf, passports, feeSkuIds: [IDS.ball], feeSkus } };
  const linked = copy.openOrders.find((order) => order.linkedOrderId !== null);
  if (linked === undefined) throw new Error("No linked order");
  const command = {
    commandId: QUEUED,
    staffId: "01900000-0000-7000-8000-00000000000a",
    at: "2027-01-15T02:00:00.000Z",
    type: "order.add_line",
    orderId: linked.id,
    body: { id: QUEUED, skuId: IDS.ball, quantity: 1, priceDataVersion: 1, unitPrice: 25050, modifiers: [] },
  };
  const entry: QueueEntry = {
    command,
    label: "Ball",
    status: "waiting",
    code: null,
    flags: [],
    inCopy: false,
    seen: false,
  };
  const taken = {
    commandId: SPLIT,
    staffId: command.staffId,
    at: command.at,
    type: "order.split_line",
    orderId: linked.id,
    lineId: QUEUED,
    body: { version: linked.version + 1, newLineId: SPLIT, amount: 100 },
  };
  const queue = split ? [entry, { ...entry, command: taken }] : [entry];
  const view = tillView(copy, queue, WEB_MODULES);
  return view.orders.flatMap((order) => passportOf(order)?.roundLines ?? []);
};

describe("the fee lines of a passport at the register", () => {
  it("keep the charge type saved when sent, and take the SKU's own while queued", () => {
    expect(roundLinesWith([{ skuId: IDS.ball, chargeType: "cart" }])).toEqual([
      { lineId: SENT, chargeType: "green" },
      { lineId: QUEUED, chargeType: "cart" },
    ]);
  });

  it("include the share split off a fee, wherever it moves", () => {
    expect(roundLinesWith([{ skuId: IDS.ball, chargeType: "cart" }], true)).toEqual([
      { lineId: SENT, chargeType: "green" },
      { lineId: QUEUED, chargeType: "cart" },
      { lineId: SPLIT, chargeType: "cart" },
    ]);
  });

  it("join with no charge type from a copy that names only the fee SKUs", () => {
    expect(roundLinesWith([])).toEqual([
      { lineId: SENT, chargeType: "green" },
      { lineId: QUEUED, chargeType: null },
    ]);
  });
});
