import { z } from "zod";

// -----
// The tag is the one the passport later takes as its external ID, so it has the
// same limit (ADR 0046).
// -----
export const DropBagBodySchema = z.strictObject({
  id: z.uuidv7(),
  bagTag: z.string().trim().min(1).max(64),
  clubs: z.int().min(1).max(99),
});

export const BagDropSchema = z.object({
  id: z.uuid(),
  bagTag: z.string(),
  clubs: z.int(),
  takenBy: z.uuid(),
  takenAt: z.iso.datetime({ offset: true }),
});

export type DropBagBody = z.infer<typeof DropBagBodySchema>;
export type BagDrop = z.infer<typeof BagDropSchema>;
