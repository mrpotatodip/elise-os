import { and, eq } from "drizzle-orm";

import type { Id } from "@repo/core";

import type { Tx } from "./database.ts";
import { type CommandAnswer, tenantCommands } from "./schema/index.ts";

export async function findCommand(
  tx: Tx,
  tenantId: Id<"Tenant">,
  commandId: Id<"Command">,
): Promise<CommandAnswer | null> {
  const [first] = await tx
    .select({ answer: tenantCommands.answer })
    .from(tenantCommands)
    .where(and(eq(tenantCommands.tenantId, tenantId), eq(tenantCommands.commandId, commandId)));
  return first?.answer ?? null;
}

// -----
// Null when the command is new, and then the caller applies it in this
// transaction. A command already applied returns the answer it was first
// given. A second request with the same ID waits on the first one's row.
// -----
export async function claimCommand(
  tx: Tx,
  tenantId: Id<"Tenant">,
  commandId: Id<"Command">,
  answer: CommandAnswer,
): Promise<CommandAnswer | null> {
  const claimed = await tx
    .insert(tenantCommands)
    .values({ tenantId, commandId, answer })
    .onConflictDoNothing()
    .returning({ commandId: tenantCommands.commandId });
  if (claimed.length > 0) return null;
  const [first] = await tx
    .select({ answer: tenantCommands.answer })
    .from(tenantCommands)
    .where(and(eq(tenantCommands.tenantId, tenantId), eq(tenantCommands.commandId, commandId)));
  if (first === undefined) throw new Error("The command insert and lookup both returned no row");
  return first.answer;
}
