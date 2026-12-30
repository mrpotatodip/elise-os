export type RoundState = "checked_in" | "started" | "finished" | "partial" | "cancelled";

const MOVES = {
  checked_in: ["started", "cancelled"],
  started: ["finished", "partial", "cancelled"],
  finished: [],
  partial: [],
  cancelled: [],
} satisfies Record<RoundState, readonly RoundState[]>;

export const mayMoveRound = (from: RoundState, to: RoundState) => MOVES[from].some((each) => each === to);

// -----
// A round that has ended is in a state it never leaves.
// -----
export const isRoundOver = (state: RoundState) => MOVES[state].length === 0;

// -----
// Only a round that went out has a caddie to rate (ADR 0035).
// -----
export const mayRateCaddie = (state: RoundState) => state !== "checked_in" && state !== "cancelled";
