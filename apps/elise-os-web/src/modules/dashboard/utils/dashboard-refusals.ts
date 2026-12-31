import type { SyncAction } from "@repo/contracts";

import { codeWords } from "./dashboard-code-words.ts";

const TYPES = new Map([
  ["shift.open", "Open a shift"],
  ["shift.close", "Close a shift"],
  ["customer.add", "Add a customer"],
  ["order_group.create", "Start an order group"],
  ["order.open", "Open an order"],
  ["order.add_line", "Add an item to an order"],
  ["order.sell_bundle", "Sell a bundle"],
  ["order.void", "Void an order"],
  ["order.void_line", "Void an item"],
  ["order.split_line", "Split an item"],
  ["order.move_line", "Move an item"],
  ["payment.record", "Take a payment"],
]);

// -----
// What happened, and what to do about it.
// -----
const REFUSALS = new Map([
  [
    "SHIFT_ALREADY_OPEN",
    ["A shift was already open on this terminal.", "Keep selling in that shift and count its cash when it closes."],
  ],
  [
    "ORDER_NUMBER_WRONG_TERMINAL",
    ["The order's number belongs to another terminal.", "Ring the sale up again on this terminal."],
  ],
  ["ORDER_NUMBER_TAKEN", ["Another order already has this number.", "Ring the sale up again."]],
  ["NO_OPEN_SHIFT", ["No shift was open on this terminal.", "Open a shift there, then record it again."]],
  ["SHIFT_MISSING", ["The shift it belongs to was never received.", "Check the terminal's shift under Shifts."]],
  ["SHIFT_CLOSED", ["The shift it belongs to was already closed.", "Record it again in the open shift."]],
  ["ORDER_CLOSED", ["The order was already paid or voided.", "Check the order with the cashier."]],
  [
    "ORDER_VERSION_STALE",
    ["The order had changed on another terminal.", "Open the order on the terminal and do it again."],
  ],
  ["SKU_ARCHIVED", ["The item is archived.", "Unarchive it in the catalogue, or sell another item."]],
  ["CADDIE_NOT_ACTIVE", ["The caddie is no longer active.", "Pick another caddie on the terminal."]],
]);

export const actionName = (type: string) => TYPES.get(type) ?? codeWords(type);

export const refusalText = (action: Pick<SyncAction, "code" | "flags">) => {
  if (action.code === null) {
    const flags = action.flags.map((flag) => codeWords(flag).toLowerCase()).join(", ");
    return { what: `It was recorded, but flagged: ${flags}.`, todo: "Check it with the cashier." };
  }
  const known = REFUSALS.get(action.code);
  const [what, todo] = known ?? [
    `It was refused: ${codeWords(action.code).toLowerCase()}.`,
    "Check with the cashier and record it again if it is still needed.",
  ];
  return { what: what ?? "", todo: todo ?? "" };
};
