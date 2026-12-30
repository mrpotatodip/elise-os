import type { RoundRating, RoundState, SetRoundBody, TerminalCopy } from "@repo/contracts";
import { mayMoveRound, mayRateCaddie } from "@repo/golf";

export type RoundAction =
  | { readonly type: "passport.set_round"; readonly orderId: string; readonly body: SetRoundBody }
  | { readonly type: "passport.set_rating"; readonly orderId: string; readonly rating: RoundRating };

type MarkedPassport = { readonly number: string; readonly caddieId: string | null; readonly state: RoundState };

export const mayMarkRounds = (copy: TerminalCopy, staffId: string) =>
  copy.staff.find((each) => each.id === staffId)?.permissions.includes("round.mark") === true;

const MARKS = {
  started: "Start",
  finished: "Finish",
  partial: "Mark partial",
  cancelled: "Cancel",
} satisfies Record<SetRoundBody["state"], string>;

// -----
// What the server would refuse, said before the action is queued.
// -----
export const roundRefusal = ({ caddieId, state }: MarkedPassport, action: RoundAction) => {
  if (action.type === "passport.set_rating") {
    return mayRateCaddie(state) ? null : "A caddie is rated only for a round that went out";
  }
  const to = action.body.state;
  if (!mayMoveRound(state, to)) return "A round cannot be marked so from its state";
  return to === "started" && caddieId === null ? "A round needs a caddie before it starts" : null;
};

export const roundCommand = ({ number }: MarkedPassport, action: RoundAction) => {
  const { orderId } = action;
  if (action.type === "passport.set_rating") {
    const label = `Rate the caddie of passport ${number}`;
    return { label, type: "golf.set_rating" as const, orderId, body: { rating: action.rating } };
  }
  const label = `${MARKS[action.body.state]} round of passport ${number}`;
  return { label, type: "golf.set_round" as const, orderId, body: action.body };
};
