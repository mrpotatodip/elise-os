import { z } from "zod";

// -----
// All the device keeps of a staff session: never the staff PIN or the staff
// session token (ADR 0043).
// -----
export const TerminalSessionSchema = z.strictObject({
  staffId: z.string(),
  signedInAt: z.int(),
  activeAt: z.int(),
});

export type TerminalSessionRecord = z.infer<typeof TerminalSessionSchema>;
