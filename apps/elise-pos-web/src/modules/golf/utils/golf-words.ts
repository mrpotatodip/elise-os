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

// -----
// What the front desk does next with a round.
// -----
export const ROUND_HELP_WORDS = {
  checked_in: "Pick a caddie and check the holes, then start the round.",
  started: "The player is on the course. Finish the round when they’re back.",
  finished: "This round is over.",
  partial: "This round ended early.",
  cancelled: "This round was cancelled.",
} satisfies Record<RoundState, string>;

export const LOCKER_KEY_STATUS_WORDS = {
  out: "is out",
  returned: "was returned",
  lost: "was lost",
} satisfies Record<LockerKey["status"], string>;
