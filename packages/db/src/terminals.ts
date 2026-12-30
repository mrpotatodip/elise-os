import { and, asc, eq, gt, isNull, sql } from "drizzle-orm";

import { parseId } from "@repo/core";

import type { Id } from "@repo/core";

import type { Db, Tx } from "./database.ts";
import { tenantStores, tenantTerminals } from "./schema/index.ts";
import { withAuth } from "./with-auth.ts";
import { withTenant } from "./with-tenant.ts";

export type TerminalRef = {
  readonly tenantId: Id<"Tenant">;
  readonly id: Id<"Terminal">;
  readonly storeId: Id<"Store">;
};

const refColumns = { tenantId: tenantTerminals.tenantId, id: tenantTerminals.id, storeId: tenantTerminals.storeId };

const toRef = (row: { tenantId: string; id: string; storeId: string }): TerminalRef => ({
  tenantId: parseId(row.tenantId),
  id: parseId(row.id),
  storeId: parseId(row.storeId),
});

export const terminalScope = ({ tenantId, id, storeId }: TerminalRef) => ({
  tenantId,
  storeIds: [storeId],
  staffId: null,
  terminalId: id,
});

export async function findTerminalCode(tx: Tx, { tenantId, id }: TerminalRef) {
  const [terminal] = await tx
    .select({ code: tenantTerminals.code })
    .from(tenantTerminals)
    .where(and(eq(tenantTerminals.tenantId, tenantId), eq(tenantTerminals.id, id)));
  if (terminal === undefined) throw new Error("A request's terminal has no row");
  return terminal.code;
}

const pairableWith = (codeHash: string, at: Date) =>
  and(
    eq(tenantTerminals.pairingCodeHash, codeHash),
    gt(tenantTerminals.pairingExpiresAt, at),
    isNull(tenantTerminals.revokedAt),
  );

export function findTerminalByPairingCode<Database extends Db>(db: Database, codeHash: string, at: Date) {
  return withAuth(db, null, async (tx): Promise<TerminalRef | null> => {
    await tx.execute(sql`select set_config('app.pairing_code_hash', ${codeHash}, true)`);
    const [terminal] = await tx.select(refColumns).from(tenantTerminals).where(pairableWith(codeHash, at));
    return terminal === undefined ? null : toRef(terminal);
  });
}

export function findTerminalByCredential<Database extends Db>(db: Database, credentialHash: string) {
  return withAuth(db, null, async (tx): Promise<TerminalRef | null> => {
    await tx.execute(sql`select set_config('app.device_credential_hash', ${credentialHash}, true)`);
    const [terminal] = await tx
      .select(refColumns)
      .from(tenantTerminals)
      .where(and(eq(tenantTerminals.credentialHash, credentialHash), isNull(tenantTerminals.revokedAt)));
    return terminal === undefined ? null : toRef(terminal);
  });
}

// -----
// Spends the pairing code and stores the credential in one statement, so a code
// used twice at once pairs one device only.
// -----
export function claimPairing<Database extends Db>(
  db: Database,
  terminal: TerminalRef,
  codeHash: string,
  credentialHash: string,
  at: Date,
) {
  return withTenant(db, terminalScope(terminal), async (tx) => {
    const [claimed] = await tx
      .update(tenantTerminals)
      .set({ credentialHash, pairingCodeHash: null, pairingExpiresAt: null })
      .where(
        and(
          eq(tenantTerminals.tenantId, terminal.tenantId),
          eq(tenantTerminals.id, terminal.id),
          pairableWith(codeHash, at),
        ),
      )
      .returning({ code: tenantTerminals.code });
    if (claimed === undefined) return null;
    const [store] = await tx
      .select({ name: tenantStores.name })
      .from(tenantStores)
      .where(and(eq(tenantStores.tenantId, terminal.tenantId), eq(tenantStores.id, terminal.storeId)));
    return store === undefined ? null : { code: claimed.code, storeName: store.name };
  });
}

export type NewTerminal = {
  readonly id: Id<"Terminal">;
  readonly storeId: string;
  readonly code: string;
  readonly pairingCodeHash: string;
  readonly pairingExpiresAt: Date;
};

export async function insertTerminal(tx: Tx, tenantId: Id<"Tenant">, terminal: NewTerminal): Promise<boolean> {
  const added = await tx
    .insert(tenantTerminals)
    .values({ tenantId, ...terminal })
    .onConflictDoNothing({ target: [tenantTerminals.tenantId, tenantTerminals.code] })
    .returning({ id: tenantTerminals.id });
  return added.length > 0;
}

export async function listTerminals(tx: Tx, tenantId: Id<"Tenant">, storeId: string) {
  const terminals = await tx
    .select({
      id: tenantTerminals.id,
      code: tenantTerminals.code,
      credentialHash: tenantTerminals.credentialHash,
      pairingExpiresAt: tenantTerminals.pairingExpiresAt,
      revokedAt: tenantTerminals.revokedAt,
    })
    .from(tenantTerminals)
    .where(and(eq(tenantTerminals.tenantId, tenantId), eq(tenantTerminals.storeId, storeId)))
    .orderBy(asc(tenantTerminals.code));
  return terminals.map(({ id, code, credentialHash, pairingExpiresAt, revokedAt }) => ({
    id: parseId<"Terminal">(id),
    code,
    paired: credentialHash !== null,
    pairingExpiresAt,
    revoked: revokedAt !== null,
  }));
}

const terminalOf = (tenantId: Id<"Tenant">, terminalId: string) =>
  and(eq(tenantTerminals.tenantId, tenantId), eq(tenantTerminals.id, terminalId));

// -----
// The row stays locked until the request's transaction ends, so a pairing in
// flight either finishes before the revoke reads it or finds it revoked.
// -----
export async function findTerminal(tx: Tx, tenantId: Id<"Tenant">, terminalId: string) {
  const [terminal] = await tx
    .select({
      storeId: tenantTerminals.storeId,
      code: tenantTerminals.code,
      credentialHash: tenantTerminals.credentialHash,
      revokedAt: tenantTerminals.revokedAt,
    })
    .from(tenantTerminals)
    .where(terminalOf(tenantId, terminalId))
    .for("update");
  if (terminal === undefined) return null;
  const { storeId, code, credentialHash, revokedAt } = terminal;
  return { storeId: parseId<"Store">(storeId), code, paired: credentialHash !== null, revokedAt };
}

export async function setTerminalRevoked(tx: Tx, tenantId: Id<"Tenant">, terminalId: string, at: Date) {
  await tx
    .update(tenantTerminals)
    .set({ revokedAt: at, pairingCodeHash: null, pairingExpiresAt: null })
    .where(terminalOf(tenantId, terminalId));
}
