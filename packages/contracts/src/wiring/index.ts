import { z } from "zod";

import { GOLF_SYNC_COMMANDS } from "../passport/commands.ts";
import { syncBodySchema, syncCommandSchema } from "../sync/dto.ts";

// -----
// Where the modules join the contracts (ADR 0036): the only shared file here
// that names a module above the POS. Contracts import no `@repo` package, so the
// API's wiring file is what fails the typecheck when a module is missing here.
// -----
export const MODULE_CONTRACTS = {
  pos: { syncCommands: [] },
  golf: { syncCommands: GOLF_SYNC_COMMANDS },
} as const;

export const SyncCommandSchema = syncCommandSchema([
  ...MODULE_CONTRACTS.pos.syncCommands,
  ...MODULE_CONTRACTS.golf.syncCommands,
]);
export const SyncBodySchema = syncBodySchema(SyncCommandSchema);

export type SyncCommand = z.infer<typeof SyncCommandSchema>;
export type SyncBody = z.infer<typeof SyncBodySchema>;
