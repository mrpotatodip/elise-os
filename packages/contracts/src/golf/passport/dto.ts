import { z } from "zod";

import { CaddieListSchema } from "../caddie/index.ts";
import { OrderSchema } from "../../order/index.ts";
import { BagDropSchema } from "./bag-drop.ts";
import { FeeSkuSchema, RoundLineSchema } from "./charge-type.ts";
import { LockerKeySchema } from "./locker-key.ts";

// -----
// The date at the store, the terminal's code and its count of the day, padded to
// three digits and with no other leading zero.
// -----
const PassportNumberSchema = z
  .string()
  .regex(/^\d{6}-[A-Z0-9]{1,8}-(\d{3}|[1-9]\d{3,9})$/u, "A passport number is like 270115-FD1-001");

export const RoundStateSchema = z.enum(["checked_in", "started", "finished", "partial", "cancelled"]);
export const HolesSchema = z.union([z.literal(9), z.literal(18), z.literal(27), z.literal(36)]);

export const RoundRatingSchema = z.enum(["poor", "fair", "good", "excellent"]);

// -----
// A round is marked with the state it moves to. `partial` says how far it got.
// -----
export const SetRoundBodySchema = z.discriminatedUnion("state", [
  z.strictObject({ state: z.enum(["started", "finished", "cancelled"]) }),
  z.strictObject({ state: z.literal("partial"), holesPlayed: z.int().min(1).max(35) }),
]);

export const SetRatingBodySchema = z.strictObject({ rating: RoundRatingSchema });

// -----
// The holes the round has once extended. The extension's fees are sold as lines.
// -----
export const ExtendRoundBodySchema = z.strictObject({ holes: HolesSchema });

// -----
// `id` and `number` are the order's. A tee time is minutes after midnight.
// -----
export const OpenPassportBodySchema = z.strictObject({
  id: z.uuidv7(),
  number: z.string(),
  playerId: z.uuidv7(),
  passportNumber: PassportNumberSchema,
  paperSerial: z.string().trim().min(1).max(32),
  holes: HolesSchema.nullable().default(null),
  cartNumber: z.string().trim().min(1).max(16).nullable().default(null),
  teeTime: z.int().min(0).max(1439).nullable().default(null),
  caddieId: z.uuidv7().nullable().default(null),
  // -----
  // The bag drop the passport takes, or null for a player with no bag. The
  // server refuses a passport that says neither; it is optional here so that a
  // terminal can still read one it queued before (ADR 0046).
  // -----
  bagDropId: z.uuidv7().nullable().optional(),
});

// -----
// Null clears the cart number.
// -----
export const SetCartBodySchema = z.strictObject({ cartNumber: z.string().trim().min(1).max(16).nullable() });

export const PassportParamSchema = z.object({ orderId: z.uuid() });

// -----
// The bag tag is the order's external ID (ADR 0029), so it has the same limit.
// -----
export const SetBagTagBodySchema = z.strictObject({ bagTag: z.string().trim().min(1).max(64) });

export const PassportSchema = z.object({
  orderId: z.uuid(),
  number: z.string(),
  paperSerial: z.string(),
  playerId: z.uuid(),
  round: z.object({
    state: RoundStateSchema,
    holes: HolesSchema.nullable(),
    cartNumber: z.string().nullable(),
    teeTime: z.int().nullable(),
    caddieId: z.uuid().nullable().default(null),
    holesPlayed: z.int().nullable().default(null),
    rating: RoundRatingSchema.nullable().default(null),
  }),
  // -----
  // The key that is out, else the last one lent.
  // -----
  lockerKey: LockerKeySchema.nullable().default(null),
  // -----
  // The round's fee lines, on whichever order each is now.
  // -----
  roundLines: z.array(RoundLineSchema).default([]),
  // -----
  // The bag the passport took at the bag drop: still held, released, or none.
  // -----
  bag: z.enum(["none", "held", "released"]).default("none"),
});

// -----
// `closedOrders` are the paid and void orders of passports whose round has not
// ended.
// Ended caddies are there too, to name the one a round already has.
// `members` are the active memberships, for a player to be found by number.
// `bags` are the store's bag drops that are not released.
// -----
export const GolfCopySchema = z.object({
  passports: z.array(PassportSchema),
  bags: z.array(BagDropSchema).default([]),
  caddies: CaddieListSchema.default([]),
  members: z.array(z.object({ partyId: z.uuid(), number: z.string() })).default([]),
  closedOrders: z.array(OrderSchema.extend({ paid: z.int() })).default([]),
  lostKeySkuId: z.uuid().nullable().default(null),
  // -----
  // The SKUs whose lines join a round, for a terminal to void offline.
  // -----
  feeSkuIds: z.array(z.uuid()).default([]),
  // -----
  // The same SKUs, each with the fee it is marked as now.
  // -----
  feeSkus: z.array(FeeSkuSchema).default([]),
});

export type RoundState = z.infer<typeof RoundStateSchema>;
export type Holes = z.infer<typeof HolesSchema>;
export type RoundRating = z.infer<typeof RoundRatingSchema>;
export type SetRoundBody = z.infer<typeof SetRoundBodySchema>;
export type SetRatingBody = z.infer<typeof SetRatingBodySchema>;
export type ExtendRoundBody = z.infer<typeof ExtendRoundBodySchema>;
export type OpenPassportBody = z.infer<typeof OpenPassportBodySchema>;
export type PassportParam = z.infer<typeof PassportParamSchema>;
export type SetBagTagBody = z.infer<typeof SetBagTagBodySchema>;
export type SetCartBody = z.infer<typeof SetCartBodySchema>;
export type Passport = z.infer<typeof PassportSchema>;
export type GolfCopy = z.infer<typeof GolfCopySchema>;
