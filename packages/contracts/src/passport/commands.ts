import { z } from "zod";

import { SetCaddieBodySchema } from "../caddie/index.ts";
import { syncEnvelope } from "../sync/envelope.ts";
import { OpenPassportBodySchema } from "./dto.ts";

// -----
// The golf module's own queued actions (ADR 0024).
// -----
export const GOLF_SYNC_COMMANDS = [
  z.strictObject({ ...syncEnvelope, type: z.literal("golf.open_passport"), body: OpenPassportBodySchema }),
  z.strictObject({
    ...syncEnvelope,
    type: z.literal("golf.set_caddie"),
    orderId: z.uuidv7(),
    body: SetCaddieBodySchema,
  }),
] as const;
