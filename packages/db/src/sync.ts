import { and, asc, desc, eq, getTableColumns, isNotNull, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import type { Id } from "@repo/core";

import type { Tx } from "./database.ts";
import { accessRoles, parties, partyStaff, posSyncActions, tenantTerminals } from "./schema/index.ts";
import type { TerminalRef } from "./terminals.ts";

export type NewSyncAction = Omit<typeof posSyncActions.$inferInsert, "tenantId">;

const terminalOf = ({ tenantId, id }: TerminalRef) =>
  and(eq(tenantTerminals.tenantId, tenantId), eq(tenantTerminals.id, id));

// -----
// The row stays locked until the request's transaction ends, so two batches of
// one terminal run one after the other, and a revoke waits for the batch.
// -----
export async function lockSyncingTerminal(tx: Tx, terminal: TerminalRef) {
  const [row] = await tx
    .select({ syncedPriceVersion: tenantTerminals.syncedPriceVersion })
    .from(tenantTerminals)
    .where(and(terminalOf(terminal), isNull(tenantTerminals.revokedAt)))
    .for("update");
  return row ?? null;
}

// -----
// Written only when the version moved, so a download does not fill the audit
// log.
// -----
export async function setSyncedPriceVersion(tx: Tx, terminal: TerminalRef, version: number): Promise<void> {
  await tx
    .update(tenantTerminals)
    .set({ syncedPriceVersion: version })
    .where(and(terminalOf(terminal), sql`${tenantTerminals.syncedPriceVersion} is distinct from ${version}`));
}

// -----
// Ended staff are returned too: a queued action may be older than the end.
// -----
export async function findSigningStaff(tx: Tx, tenantId: Id<"Tenant">, staffId: string) {
  const [staff] = await tx
    .select({ storeIds: partyStaff.storeIds, endedAt: partyStaff.endedAt, permissions: accessRoles.permissions })
    .from(partyStaff)
    .innerJoin(accessRoles, and(eq(accessRoles.tenantId, partyStaff.tenantId), eq(accessRoles.id, partyStaff.roleId)))
    .where(and(eq(partyStaff.tenantId, tenantId), eq(partyStaff.partyId, staffId)));
  return staff ?? null;
}

const actionOf = (tenantId: Id<"Tenant">, commandId: string) =>
  and(eq(posSyncActions.tenantId, tenantId), eq(posSyncActions.commandId, commandId));

export async function findSyncAction(tx: Tx, tenantId: Id<"Tenant">, commandId: string) {
  const [action] = await tx.select().from(posSyncActions).where(actionOf(tenantId, commandId));
  return action ?? null;
}

export async function insertSyncAction(tx: Tx, tenantId: Id<"Tenant">, action: NewSyncAction): Promise<void> {
  await tx.insert(posSyncActions).values({ tenantId, ...action });
}

// -----
// What staff still have to look at: refused or flagged, and not yet resolved.
// -----
const needsStaff = sql`${posSyncActions.outcome} = 'refused' or cardinality(${posSyncActions.flags}) > 0`;

const signer = alias(parties, "signer");
const resolver = alias(parties, "resolver");

// -----
// The signer's name is null when the device named nobody the tenant knows.
// -----
const actionRows = (tx: Tx) =>
  tx
    .select({
      ...getTableColumns(posSyncActions),
      staffName: signer.displayName,
      terminalCode: tenantTerminals.code,
      resolvedByName: resolver.displayName,
    })
    .from(posSyncActions)
    .innerJoin(
      tenantTerminals,
      and(eq(tenantTerminals.tenantId, posSyncActions.tenantId), eq(tenantTerminals.id, posSyncActions.terminalId)),
    )
    .leftJoin(signer, and(eq(signer.tenantId, posSyncActions.tenantId), eq(signer.id, posSyncActions.staffId)))
    .leftJoin(
      resolver,
      and(eq(resolver.tenantId, posSyncActions.tenantId), eq(resolver.id, posSyncActions.resolvedBy)),
    );

const ofStore = (tenantId: Id<"Tenant">, storeId: string) =>
  and(eq(posSyncActions.tenantId, tenantId), eq(posSyncActions.storeId, storeId));

export function listOpenSyncActions(tx: Tx, tenantId: Id<"Tenant">, storeId: string) {
  return actionRows(tx)
    .where(and(ofStore(tenantId, storeId), isNull(posSyncActions.resolvedAt), sql`(${needsStaff})`))
    .orderBy(asc(posSyncActions.receivedAt), asc(posSyncActions.occurredAt), asc(posSyncActions.commandId));
}

// -----
// Newest first, and only so many: the list of resolved ones never stops growing.
// -----
export function listResolvedSyncActions(tx: Tx, tenantId: Id<"Tenant">, storeId: string, limit: number) {
  return actionRows(tx)
    .where(and(ofStore(tenantId, storeId), isNotNull(posSyncActions.resolvedAt)))
    .orderBy(desc(posSyncActions.resolvedAt), desc(posSyncActions.commandId))
    .limit(limit);
}

export type Resolution = { readonly resolvedBy: string; readonly resolvedAt: Date; readonly resolutionNote: string };

// -----
// False when the action needs no resolving or already has one.
// -----
export async function setSyncActionResolved(
  tx: Tx,
  tenantId: Id<"Tenant">,
  commandId: string,
  resolution: Resolution,
): Promise<boolean> {
  const resolved = await tx
    .update(posSyncActions)
    .set(resolution)
    .where(and(actionOf(tenantId, commandId), isNull(posSyncActions.resolvedAt), sql`(${needsStaff})`))
    .returning({ commandId: posSyncActions.commandId });
  return resolved.length > 0;
}
