import { z } from "zod";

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
});

export const PassportParamSchema = z.object({ orderId: z.uuid() });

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
  }),
  // -----
  // The key that is out, else the last one lent.
  // -----
  lockerKey: LockerKeySchema.nullable().default(null),
});

export const GolfCopySchema = z.object({
  passports: z.array(PassportSchema),
  lostKeySkuId: z.uuid().nullable().default(null),
});

export type RoundState = z.infer<typeof RoundStateSchema>;
export type Holes = z.infer<typeof HolesSchema>;
export type OpenPassportBody = z.infer<typeof OpenPassportBodySchema>;
export type PassportParam = z.infer<typeof PassportParamSchema>;
export type Passport = z.infer<typeof PassportSchema>;
export type GolfCopy = z.infer<typeof GolfCopySchema>;
