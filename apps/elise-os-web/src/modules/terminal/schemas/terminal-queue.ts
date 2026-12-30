import { SyncCommandSchema } from "@repo/contracts";
import { z } from "zod";

// -----
// One action in the terminal's queue. `inCopy` is true once a terminal copy
// downloaded after the server answered it: until then the action is replayed
// on the copy.
// -----
export const QueueEntrySchema = z.object({
  command: SyncCommandSchema,
  label: z.string(),
  status: z.enum(["waiting", "sent", "refused"]),
  code: z.string().nullable(),
  flags: z.array(z.string()),
  inCopy: z.boolean(),
});

export type QueueEntry = z.infer<typeof QueueEntrySchema>;
