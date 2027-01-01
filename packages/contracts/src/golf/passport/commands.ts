import { z } from "zod";

import { SetCaddieBodySchema } from "../caddie/index.ts";
import { syncEnvelope } from "../../sync/envelope.ts";
import { DropBagBodySchema, ReleaseBagBodySchema } from "./bag-drop.ts";
import {
  ExtendRoundBodySchema,
  OpenPassportBodySchema,
  SetBagTagBodySchema,
  SetCartBodySchema,
  SetRatingBodySchema,
  SetRoundBodySchema,
} from "./dto.ts";
import { LendLockerKeyBodySchema, LostKeyLineBodySchema } from "./locker-key.ts";

const onPassport = { ...syncEnvelope, orderId: z.uuidv7() };
const onLoan = { ...onPassport, loanId: z.uuidv7() };

// -----
// The golf module's own queued actions (ADR 0024).
// -----
export const GOLF_SYNC_COMMANDS = [
  z.strictObject({ ...syncEnvelope, type: z.literal("golf.drop_bag"), body: DropBagBodySchema }),
  z.strictObject({
    ...syncEnvelope,
    type: z.literal("golf.release_bag"),
    bagDropId: z.uuidv7(),
    body: ReleaseBagBodySchema,
  }),
  z.strictObject({ ...syncEnvelope, type: z.literal("golf.open_passport"), body: OpenPassportBodySchema }),
  z.strictObject({ ...onPassport, type: z.literal("golf.lend_locker_key"), body: LendLockerKeyBodySchema }),
  z.strictObject({ ...onLoan, type: z.literal("golf.return_locker_key") }),
  z.strictObject({ ...onLoan, type: z.literal("golf.lose_locker_key"), body: LostKeyLineBodySchema }),
  z.strictObject({
    ...syncEnvelope,
    type: z.literal("golf.set_caddie"),
    orderId: z.uuidv7(),
    body: SetCaddieBodySchema,
  }),
  z.strictObject({ ...onPassport, type: z.literal("golf.set_cart"), body: SetCartBodySchema }),
  z.strictObject({
    ...syncEnvelope,
    type: z.literal("golf.set_bag_tag"),
    orderId: z.uuidv7(),
    body: SetBagTagBodySchema,
  }),
  z.strictObject({
    ...syncEnvelope,
    type: z.literal("golf.set_round"),
    orderId: z.uuidv7(),
    body: SetRoundBodySchema,
  }),
  z.strictObject({
    ...syncEnvelope,
    type: z.literal("golf.set_rating"),
    orderId: z.uuidv7(),
    body: SetRatingBodySchema,
  }),
  z.strictObject({ ...onPassport, type: z.literal("golf.extend_round"), body: ExtendRoundBodySchema }),
] as const;

export type GolfSyncCommand = z.infer<(typeof GOLF_SYNC_COMMANDS)[number]>;
