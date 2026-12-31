import type { Holes, RoundRating, RoundState, SetRoundBody, TerminalCopy } from "@repo/contracts";
import { isRoundOver, mayMoveRound, mayRateCaddie } from "@repo/golf";

export type RoundAction =
  | { readonly type: "passport.set_round"; readonly orderId: string; readonly body: SetRoundBody }
  | { readonly type: "passport.set_rating"; readonly orderId: string; readonly rating: RoundRating }
  | { readonly type: "passport.extend_round"; readonly orderId: string; readonly holes: Holes };

type MarkedPassport = {
  readonly number: string;
  readonly caddieId: string | null;
  readonly state: RoundState;
  readonly holes: number | null;
};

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
export const roundRefusal = ({ caddieId, state, holes }: MarkedPassport, action: RoundAction) => {
  if (action.type === "passport.extend_round") {
    if (isRoundOver(state)) return "This round has ended";
    return holes !== null && action.holes <= holes ? "An extension adds holes" : null;
  }
  if (action.type === "passport.set_rating") {
    return mayRateCaddie(state) ? null : "A caddie is rated only for a round that went out";
  }
  const to = action.body.state;
  if (!mayMoveRound(state, to)) return "A round cannot be marked so from its state";
  return to === "started" && caddieId === null ? "A round needs a caddie before it starts" : null;
};

// -----
// `who` names the passport in the activity list: its player where there is one.
// -----
export const roundCommand = (who: string, action: RoundAction) => {
  const { orderId } = action;
  if (action.type === "passport.extend_round") {
    const label = `Extend round of ${who} to ${action.holes} holes`;
    return { label, type: "golf.extend_round" as const, orderId, body: { holes: action.holes } };
  }
  if (action.type === "passport.set_rating") {
    const label = `Rate the caddie of ${who}`;
    return { label, type: "golf.set_rating" as const, orderId, body: { rating: action.rating } };
  }
  const label = `${MARKS[action.body.state]} round of ${who}`;
  return { label, type: "golf.set_round" as const, orderId, body: action.body };
};
