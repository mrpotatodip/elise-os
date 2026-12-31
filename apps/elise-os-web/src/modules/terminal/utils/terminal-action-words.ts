import type { WebModules } from "#/lib/terminal-module";

import type { QueueEntry } from "../schemas/terminal-queue.ts";
import { terminalModules } from "./terminal-module-set.ts";

const REASONS = new Map([
  ["NOT_FOUND", "the server does not have the order or item"],
  ["COMMAND_FAILED", "the server could not record it"],
  ["STAFF_NOT_ALLOWED", "this staff member cannot work at this store"],
  ["STAFF_ENDED", "this staff member's role had ended"],
  ["PRICE_DATA_STALE", "the prices were older than this terminal's last download"],
  ["NO_OPEN_SHIFT", "this terminal had no open shift"],
  ["SHIFT_ALREADY_OPEN", "a shift was already open"],
  ["SHIFT_CLOSED", "the shift was already closed"],
  ["CUSTOMER_REQUIRED", "the item needs a customer on the order"],
  ["MODIFIER_PICKS", "the choices do not fit the item"],
  ["EXTERNAL_ID_TAKEN", "another order already held this external ID"],
  ["PRICE_NOT_SYNCED", "the price differed from the server's"],
  ["LINKED_ORDER", "the order was closed, so it went on a linked order"],
  ["PAYMENT_UNALLOCATED", "part of the payment became store credit"],
  ["SHIFT_MISSING", "it went in the open shift"],
  ["ORDER_VERSION_STALE", "the order changed on another terminal"],
  ["ORDER_HAS_ALLOCATIONS", "money has been taken for this order"],
  ["ORDER_CLOSED", "the order was already paid or void"],
  ["LINE_VOID", "the line was already void"],
  ["FORBIDDEN", "the staff member's permission role did not allow it"],
  ["MODULE_OFF", "the module is off for this business"],
]);

export const actionWords = ({ label, status, code, flags }: QueueEntry, modules: WebModules) => {
  const added = new Map(terminalModules(modules).flatMap(([, module]) => Object.entries(module.words ?? {})));
  const reason = (of: string) => REASONS.get(of) ?? added.get(of) ?? of;
  const why = code === null ? flags.map(reason).join(", ") : reason(code);
  return why === "" ? `${label} · ${status}` : `${label} · ${status}: ${why}`;
};
