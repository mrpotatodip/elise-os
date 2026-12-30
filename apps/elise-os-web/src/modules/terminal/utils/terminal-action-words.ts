import type { QueueEntry } from "../schemas/terminal-queue.ts";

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
  ["BAG_TAG_TAKEN", "another passport already had this bag tag"],
  ["PRICE_NOT_SYNCED", "the price differed from the server's"],
  ["LINKED_ORDER", "the order was closed, so it went on a linked order"],
  ["PAYMENT_UNALLOCATED", "part of the payment became store credit"],
  ["SHIFT_MISSING", "it went in the open shift"],
  ["ORDER_VERSION_STALE", "the order changed on another terminal"],
  ["ORDER_HAS_ALLOCATIONS", "money has been taken for this order"],
  ["ORDER_CLOSED", "the order was already paid or void"],
  ["LINE_VOID", "the line was already void"],
  ["PAPER_SERIAL_TAKEN", "another passport already had this paper serial"],
  ["PASSPORT_NUMBER_TAKEN", "another passport already had this number"],
  ["CADDIE_NOT_ACTIVE", "the caddie was no longer active"],
  ["ROUND_ENDED", "the round had already ended"],
  ["HOLES_NOT_MORE", "the round already had more holes"],
  ["ROUND_MOVE", "the round had already moved on"],
  ["CADDIE_REQUIRED", "the round had no caddie"],
  ["ROUND_NOT_PLAYED", "the round had not gone out"],
  ["FORBIDDEN", "the staff member's permission role did not allow it"],
  ["MODULE_OFF", "the module is off for this business"],
  ["LOCKER_KEY_OUT", "a locker key was out, so the order was not paid"],
  ["LOCKER_KEY_ALREADY_OUT", "the passport already had a locker key out"],
  ["LOCKER_KEY_RETURNED", "the key had already been returned"],
  ["LOCKER_KEY_LOST", "the key had already been marked lost"],
  ["LOST_KEY_SKU_CHANGED", "the lost-key item had changed"],
]);

const reason = (code: string) => REASONS.get(code) ?? code;

export const actionWords = ({ label, status, code, flags }: QueueEntry) => {
  const why = code === null ? flags.map(reason).join(", ") : reason(code);
  return why === "" ? `${label} · ${status}` : `${label} · ${status}: ${why}`;
};
