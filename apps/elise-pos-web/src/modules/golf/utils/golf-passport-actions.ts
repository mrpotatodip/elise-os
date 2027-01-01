import type { Holes, LockerKey, RoundRating, RoundState, SyncCommand, TerminalCopy } from "@repo/contracts";
import { businessDateOf, parseInstant, parseLocalTime, parseTimeZone } from "@repo/core";
import { isRoundOver, nextPassportCount, passportNumber, type PassportCount } from "@repo/golf";

import type { TillRoundLine } from "./golf-round-fees.ts";

export type PassportDetails = {
  readonly playerId: string;
  readonly paperSerial: string;
  readonly holes: Holes | null;
  readonly cartNumber: string | null;
  readonly teeTime: number | null;
  readonly caddieId: string | null;
  // -----
  // The dropped bag the passport is opened from; null says there is no bag.
  // -----
  readonly bagDropId: string | null;
};

export type PassportAction =
  | (PassportDetails & { readonly type: "passport.open"; readonly orderId: string })
  | { readonly type: "passport.set_caddie"; readonly orderId: string; readonly caddieId: string }
  // -----
  // Null clears the cart number.
  // -----
  | { readonly type: "passport.set_cart"; readonly orderId: string; readonly cartNumber: string | null };

export type BagTagAction = { readonly type: "passport.tag"; readonly orderId: string; readonly bagTag: string };

// -----
// What the register shows of an order's passport.
// -----
export type TillPassport = {
  readonly number: string;
  readonly paperSerial: string;
  readonly caddieId: string | null;
  readonly cartNumber: string | null;
  readonly state: RoundState;
  readonly holes: Holes | null;
  readonly holesPlayed: number | null;
  readonly rating: RoundRating | null;
  readonly lockerKey: LockerKey | null;
  readonly roundLines: readonly TillRoundLine[];
};

export const NO_PASSPORTS: PassportCount = { date: "", count: 0 };

export const passportIn = (copy: TerminalCopy, orderId: string): TillPassport | null => {
  const passport = copy.golf?.passports.find((each) => each.orderId === orderId);
  if (passport === undefined) return null;
  const { number, paperSerial, round, lockerKey } = passport;
  const { caddieId, cartNumber, state, holes, holesPlayed, rating } = round;
  const { roundLines } = passport;
  return { number, paperSerial, caddieId, cartNumber, state, holes, holesPlayed, rating, lockerKey, roundLines };
};

// -----
// A paid or void passport stays at the register until its round ends and its
// locker key is in.
// -----
export const staysWhenClosed = ({ state, lockerKey }: TillPassport) =>
  !isRoundOver(state) || lockerKey?.status === "out";

// -----
// The paid and void orders the desk still keeps.
// -----
export const closedPassportOrders = (copy: TerminalCopy) => copy.golf?.closedOrders ?? [];

export const queuedPassport = ({ body }: Extract<SyncCommand, { type: "golf.open_passport" }>): TillPassport => ({
  number: body.passportNumber,
  paperSerial: body.paperSerial,
  caddieId: body.caddieId,
  cartNumber: body.cartNumber,
  state: "checked_in",
  holes: body.holes,
  holesPlayed: null,
  rating: null,
  lockerKey: null,
  roundLines: [],
});

export const bagTagCommand = (who: string, { orderId, bagTag }: BagTagAction) => ({
  label: `Bag tag ${bagTag} for ${who}`,
  type: "golf.set_bag_tag" as const,
  orderId,
  body: { bagTag },
});

// -----
// Only the passports this terminal knows of. The server refuses a serial that
// another terminal took since the last copy.
// -----
export const serialHolder = (passports: readonly TillPassport[], paperSerial: string) => {
  const wanted = paperSerial.trim().toLowerCase();
  return passports.find((passport) => passport.paperSerial.toLowerCase() === wanted) ?? null;
};

export const nextPassport = (copy: TerminalCopy, last: PassportCount, terminalCode: string, at: number) => {
  const clock = {
    timezone: parseTimeZone(copy.store.timezone),
    dayCutoff: parseLocalTime(copy.store.dayCutoffMinutes),
  };
  const date = businessDateOf(parseInstant(at), clock);
  const count = nextPassportCount(last, date);
  return { count, number: passportNumber(date, terminalCode, count.count) };
};
