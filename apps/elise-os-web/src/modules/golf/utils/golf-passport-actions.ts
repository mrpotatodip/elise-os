import type { Holes, LockerKey, RoundState, SyncCommand, TerminalCopy } from "@repo/contracts";
import { businessDateOf, parseInstant, parseLocalTime, parseTimeZone } from "@repo/core";
import { nextPassportCount, passportNumber, type PassportCount } from "@repo/golf";

export type PassportDetails = {
  readonly playerId: string;
  readonly paperSerial: string;
  readonly holes: Holes | null;
  readonly cartNumber: string | null;
  readonly teeTime: number | null;
  readonly caddieId: string | null;
};

export type PassportAction =
  | (PassportDetails & { readonly type: "passport.open"; readonly orderId: string })
  | { readonly type: "passport.set_caddie"; readonly orderId: string; readonly caddieId: string };

export type BagTagAction = { readonly type: "passport.tag"; readonly orderId: string; readonly bagTag: string };

// -----
// What the register shows of an order's passport.
// -----
export type TillPassport = {
  readonly number: string;
  readonly paperSerial: string;
  readonly caddieId: string | null;
  readonly roundOver: boolean;
  readonly lockerKey: LockerKey | null;
};

export const NO_PASSPORTS: PassportCount = { date: "", count: 0 };

const OVER: ReadonlySet<RoundState> = new Set(["finished", "partial", "cancelled"]);

export const passportIn = (copy: TerminalCopy, orderId: string): TillPassport | null => {
  const passport = copy.golf?.passports.find((each) => each.orderId === orderId);
  if (passport === undefined) return null;
  const { number, paperSerial, round, lockerKey } = passport;
  return { number, paperSerial, caddieId: round.caddieId, roundOver: OVER.has(round.state), lockerKey };
};

// -----
// The paid orders the desk still adds to: their round has not ended.
// -----
export const paidPassportOrders = (copy: TerminalCopy) => copy.golf?.closedOrders ?? [];

export const queuedPassport = ({ body }: Extract<SyncCommand, { type: "golf.open_passport" }>): TillPassport => ({
  number: body.passportNumber,
  paperSerial: body.paperSerial,
  caddieId: body.caddieId,
  roundOver: false,
  lockerKey: null,
});

export const bagTagCommand = (number: string, { orderId, bagTag }: BagTagAction) => ({
  label: `Bag tag ${bagTag} for passport ${number}`,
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
