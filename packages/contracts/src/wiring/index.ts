import { z } from "zod";

import { GOLF_SYNC_COMMANDS } from "../golf/passport/commands.ts";
import { GolfCopySchema } from "../golf/passport/dto.ts";
import { syncBodySchema, syncCommandSchema } from "../sync/dto.ts";
import { terminalCopySchema } from "../terminal-copy/dto.ts";

// -----
// Where the modules join the contracts (ADR 0036): the only shared file here
// that names a module above the POS. Contracts import no `@repo` package, so the
// API's wiring file is what fails the typecheck when a module is missing here.
// -----
export const MODULE_CONTRACTS = {
  pos: { syncCommands: [] },
  golf: { syncCommands: GOLF_SYNC_COMMANDS, copy: GolfCopySchema.nullable().default(null) },
} as const;

// -----
// Both builders read the list above, so a new entry cannot be left out.
// -----
type Contracts = typeof MODULE_CONTRACTS;
type CopyParts = {
  [
    Name in keyof Contracts as Contracts[Name] extends { readonly copy: z.ZodType } ? Name : never
  ]: Contracts[Name] extends { readonly copy: infer Part } ? Part : never;
};

// SAFETY: it keeps each entry that has a `copy`, under its name, as `CopyParts` does.
const copyParts = Object.fromEntries(
  Object.entries(MODULE_CONTRACTS).flatMap(([name, contract]) => ("copy" in contract ? [[name, contract.copy]] : [])),
) as CopyParts;

export const TerminalCopySchema = terminalCopySchema(copyParts);

export type TerminalCopy = z.infer<typeof TerminalCopySchema>;

export const SyncCommandSchema = syncCommandSchema(
  Object.values(MODULE_CONTRACTS).flatMap(
    (contract): readonly Contracts[keyof Contracts]["syncCommands"][number][] => contract.syncCommands,
  ),
);
export const SyncBodySchema = syncBodySchema(SyncCommandSchema);

export type SyncCommand = z.infer<typeof SyncCommandSchema>;
export type SyncBody = z.infer<typeof SyncBodySchema>;
