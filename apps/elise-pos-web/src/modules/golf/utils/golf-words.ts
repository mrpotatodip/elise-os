import type { LockerKey, RoundState } from "@repo/contracts";

export const PASSPORT_WORDS = {
  cardLabel: "Passport",
  showsExternalId: true,
  hidesSearch: true,
  noteLabel: "Slip number",
  notePrefix: "Slip",
  paid: "This passport is paid. Added items go on a linked order, to pay once they are sent.",
  voided: "This passport is void. End its round to free the bag tag.",
};

export const ROUND_STATE_WORDS = {
  checked_in: "Checked in",
  started: "Started",
  finished: "Finished",
  partial: "Partial",
  cancelled: "Cancelled",
} satisfies Record<RoundState, string>;

export const LOCKER_KEY_STATUS_WORDS = {
  out: "is out",
  returned: "was returned",
  lost: "was lost",
} satisfies Record<LockerKey["status"], string>;
