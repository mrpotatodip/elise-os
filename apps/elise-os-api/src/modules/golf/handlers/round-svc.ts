import { Effect } from "effect";
import { lockRound, setRoundCart, setRoundHoles, setRoundRating, setRoundState } from "@repo/db";
import { isRoundOver, mayMoveRound, mayRateCaddie } from "@repo/golf";

import type { ExtendRoundBody, Passport, SetCartBody, SetRatingBody, SetRoundBody } from "@repo/contracts";
import type { StaffContext, TerminalRef, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { dbQuery, Refused } from "#/lib/effect-runner";
import type { WriteError } from "#/lib/write-query";

import { writeQuery } from "./golf-write-query";
import { getPassportSvc } from "./passport-svc";
import { voidRoundLinesSvc } from "./round-lines-svc";

// -----
// Checked here and not by the route, so a queued action is held to it too.
// -----
const requireRoundMark = (staff: StaffContext): Effect.Effect<void, Refused> => {
  if (staff.permissions.includes("round.mark")) return Effect.void;
  const message = "Your permission role does not allow this";
  return Effect.fail(new Refused({ status: 403, code: "FORBIDDEN", message }));
};

type RoundMark = {
  readonly terminal: TerminalRef;
  readonly staff: StaffContext;
  readonly orderId: string;
  readonly body: SetRoundBody;
};

const lockedPassport = (tx: Tx, terminal: TerminalRef, orderId: string) =>
  Effect.gen(function* () {
    yield* dbQuery(() => lockRound(tx, terminal.tenantId, orderId));
    return yield* getPassportSvc(tx, terminal, orderId);
  });

// -----
// A round already marked so is left alone, so a repeated request is answered as
// the first was.
// -----
export const setRoundSvc = (
  deps: AppDeps,
  tx: Tx,
  { terminal, staff, orderId, body }: RoundMark,
): Effect.Effect<Passport, WriteError> =>
  Effect.gen(function* () {
    yield* requireRoundMark(staff);
    const passport = yield* lockedPassport(tx, terminal, orderId);
    const { state, caddieId } = passport.round;
    const holesPlayed = body.state === "partial" ? body.holesPlayed : null;
    if (state === body.state && passport.round.holesPlayed === holesPlayed) return passport;
    if (!mayMoveRound(state, body.state)) {
      const message = "A round cannot be marked so from its state";
      return yield* new Refused({ status: 409, code: "ROUND_MOVE", message });
    }
    if (body.state === "started" && caddieId === null) {
      const message = "A round needs a caddie before it starts";
      return yield* new Refused({ status: 409, code: "CADDIE_REQUIRED", message });
    }
    yield* writeQuery(() => setRoundState(tx, terminal.tenantId, orderId, body.state, holesPlayed));
    if (body.state === "cancelled") {
      yield* voidRoundLinesSvc(deps, tx, { terminal, staff, roundOrderId: orderId });
    }
    return { ...passport, round: { ...passport.round, state: body.state, holesPlayed } };
  });

// -----
// An extension sells its own lines. This records how far the round now goes.
// -----
export const extendRoundSvc = (
  tx: Tx,
  terminal: TerminalRef,
  orderId: string,
  { holes }: ExtendRoundBody,
): Effect.Effect<Passport, WriteError> =>
  Effect.gen(function* () {
    const passport = yield* lockedPassport(tx, terminal, orderId);
    const { state, holes: currentHoles } = passport.round;
    if (currentHoles === holes) return passport;
    if (isRoundOver(state)) {
      return yield* new Refused({ status: 409, code: "ROUND_ENDED", message: "This round has ended" });
    }
    if (currentHoles !== null && holes < currentHoles) {
      const message = "An extension adds holes";
      return yield* new Refused({ status: 409, code: "HOLES_NOT_MORE", message });
    }
    yield* writeQuery(() => setRoundHoles(tx, terminal.tenantId, orderId, holes));
    return { ...passport, round: { ...passport.round, holes } };
  });

export const setCartSvc = (
  tx: Tx,
  terminal: TerminalRef,
  staff: StaffContext,
  orderId: string,
  { cartNumber }: SetCartBody,
): Effect.Effect<Passport, WriteError> =>
  Effect.gen(function* () {
    yield* requireRoundMark(staff);
    const passport = yield* lockedPassport(tx, terminal, orderId);
    if (isRoundOver(passport.round.state)) {
      return yield* new Refused({ status: 409, code: "ROUND_ENDED", message: "This round has ended" });
    }
    yield* writeQuery(() => setRoundCart(tx, terminal.tenantId, orderId, cartNumber));
    return { ...passport, round: { ...passport.round, cartNumber } };
  });

export const setRatingSvc = (
  tx: Tx,
  terminal: TerminalRef,
  staff: StaffContext,
  orderId: string,
  { rating }: SetRatingBody,
): Effect.Effect<Passport, WriteError> =>
  Effect.gen(function* () {
    yield* requireRoundMark(staff);
    const passport = yield* lockedPassport(tx, terminal, orderId);
    if (!mayRateCaddie(passport.round.state)) {
      const message = "A caddie is rated only for a round that went out";
      return yield* new Refused({ status: 409, code: "ROUND_NOT_PLAYED", message });
    }
    yield* writeQuery(() => setRoundRating(tx, terminal.tenantId, orderId, rating));
    return { ...passport, round: { ...passport.round, rating } };
  });
