import { and, asc, eq, isNull, sql } from "drizzle-orm";

import type { Id } from "@repo/core";

import type { Tx } from "../database.ts";
import { golfOutlets, golfOutletTerminals, tenantTerminals } from "../schema/index.ts";

export type NewOutlet = { readonly id: string; readonly storeId: string; readonly name: string };

export function listOutlets(tx: Tx, tenantId: Id<"Tenant">, storeId: string) {
  return tx
    .select({ id: golfOutlets.id, name: golfOutlets.name })
    .from(golfOutlets)
    .where(and(eq(golfOutlets.tenantId, tenantId), eq(golfOutlets.storeId, storeId)))
    .orderBy(asc(sql`lower(${golfOutlets.name})`));
}

// -----
// A revoked terminal adds no more lines, so it is not offered. Its membership
// stays, for the lines it added.
// -----
export function listOutletTerminals(tx: Tx, tenantId: Id<"Tenant">, storeId: string) {
  return tx
    .select({ id: tenantTerminals.id, code: tenantTerminals.code, outletId: golfOutletTerminals.outletId })
    .from(tenantTerminals)
    .leftJoin(
      golfOutletTerminals,
      and(
        eq(golfOutletTerminals.tenantId, tenantTerminals.tenantId),
        eq(golfOutletTerminals.terminalId, tenantTerminals.id),
      ),
    )
    .where(
      and(
        eq(tenantTerminals.tenantId, tenantId),
        eq(tenantTerminals.storeId, storeId),
        isNull(tenantTerminals.revokedAt),
      ),
    )
    .orderBy(asc(tenantTerminals.code));
}

export async function findOutlet(tx: Tx, tenantId: Id<"Tenant">, outletId: string) {
  const [outlet] = await tx
    .select({ id: golfOutlets.id, storeId: golfOutlets.storeId, name: golfOutlets.name })
    .from(golfOutlets)
    .where(and(eq(golfOutlets.tenantId, tenantId), eq(golfOutlets.id, outletId)));
  return outlet ?? null;
}

// -----
// An ID already used is left alone, so a resent outlet writes nothing.
// -----
export async function insertOutlet(tx: Tx, tenantId: Id<"Tenant">, outlet: NewOutlet): Promise<void> {
  await tx
    .insert(golfOutlets)
    .values({ tenantId, ...outlet })
    .onConflictDoNothing({ target: [golfOutlets.tenantId, golfOutlets.id] });
}

export async function setTerminalOutlet(
  tx: Tx,
  tenantId: Id<"Tenant">,
  terminalId: string,
  outletId: string | null,
): Promise<void> {
  await tx
    .insert(golfOutletTerminals)
    .values({ tenantId, terminalId, outletId })
    .onConflictDoUpdate({
      target: [golfOutletTerminals.tenantId, golfOutletTerminals.terminalId],
      set: { outletId },
    });
}
