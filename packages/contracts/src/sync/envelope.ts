import { z } from "zod";

// -----
// `staffId` signed the action on the device at `at`.
// -----
export const syncEnvelope = { commandId: z.uuidv7(), staffId: z.uuidv7(), at: z.iso.datetime({ offset: true }) };
