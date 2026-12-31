import type { QueuedCommand } from "@repo/contracts";
import { z } from "zod";

// -----
// One action in the terminal's queue. `command` takes the shape of the modules
// the register has. `inCopy` is true once a terminal copy downloaded after the
// server answered it: until then the action is replayed on the copy. `seen` is
// true once a signed-in staff member says they have seen a refusal.
// -----
export const queueEntrySchema = (command: z.ZodType<QueuedCommand>) =>
  z.object({
    command,
    label: z.string(),
    status: z.enum(["waiting", "sent", "refused"]),
    code: z.string().nullable(),
    flags: z.array(z.string()),
    inCopy: z.boolean(),
    seen: z.boolean().default(false),
  });

export type QueueEntry = z.infer<ReturnType<typeof queueEntrySchema>>;
