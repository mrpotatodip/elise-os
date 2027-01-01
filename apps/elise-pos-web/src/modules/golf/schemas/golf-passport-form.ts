import { z } from "zod";

import { KeyNumberSchema } from "./golf-locker-key-form.ts";

// -----
// What the fields hold. An empty optional field is left out of the passport.
// -----
export const PassportFormSchema = z.object({
  playerId: z.string().min(1, "Choose a player"),
  // -----
  // A dropped bag's id, or "none" for no bag.
  // -----
  bag: z.string().min(1, "Choose a bag, or No bag"),
  keyNumber: KeyNumberSchema,
  paperSerial: z.string().trim().min(1, "Type the paper's serial").max(32, "At most 32 characters"),
  holes: z.string(),
  cartNumber: z.string().trim().max(16, "At most 16 characters"),
  teeTime: z.string(),
  caddieId: z.string(),
});

export type PassportForm = z.infer<typeof PassportFormSchema>;

const HOLES_PLAYED = "Type the holes played, 1 to 35";

export const HolesPlayedFormSchema = z.object({
  holesPlayed: z
    .string()
    .trim()
    .regex(/^([1-9]|[12]\d|3[0-5])$/u, HOLES_PLAYED),
});

export const BagTagFormSchema = z.object({ value: z.string().trim().min(1, "Type the bag tag") });

// -----
// An empty cart number clears it.
// -----
export const CartFormSchema = z.object({ value: z.string().trim().max(16, "At most 16 characters") });
