import { and, eq, gt, isNull, sql } from "drizzle-orm";

import { parseId } from "@repo/core";

import type { Id } from "@repo/core";

import type { Db, Tx } from "./database.ts";
import { parties, partyInvites, partyPersons, partyStaff } from "./schema/index.ts";
import { withAuth } from "./with-auth.ts";
import { withTenant } from "./with-tenant.ts";

export type NewInvite = {
  readonly id: Id<"Invite">;
  readonly partyId: string;
  readonly email: string | null;
  readonly phone: string | null;
  readonly tokenHash: string;
  readonly expiresAt: Date;
};

export type Invite = {
  readonly id: Id<"Invite">;
  readonly tenantId: Id<"Tenant">;
  readonly partyId: string;
  readonly email: string | null;
};

const pendingAt = (at: Date) => and(isNull(partyInvites.acceptedAt), gt(partyInvites.expiresAt, at));

export async function insertInvite(tx: Tx, tenantId: Id<"Tenant">, invite: NewInvite, at: Date) {
  await tx
    .update(partyInvites)
    .set({ expiresAt: at })
    .where(and(eq(partyInvites.tenantId, tenantId), eq(partyInvites.partyId, invite.partyId), pendingAt(at)));
  await tx.insert(partyInvites).values({ tenantId, ...invite });
}

export function findInviteByToken<Database extends Db>(db: Database, tokenHash: string, at: Date) {
  return withAuth(db, null, async (tx): Promise<Invite | "used" | "expired" | null> => {
    await tx.execute(sql`select set_config('app.invite_token_hash', ${tokenHash}, true)`);
    const [found] = await tx
      .select({
        id: partyInvites.id,
        tenantId: partyInvites.tenantId,
        partyId: partyInvites.partyId,
        email: partyInvites.email,
        acceptedAt: partyInvites.acceptedAt,
        expiresAt: partyInvites.expiresAt,
      })
      .from(partyInvites)
      .where(eq(partyInvites.tokenHash, tokenHash));
    if (found === undefined) return null;
    const { acceptedAt, expiresAt, ...invite } = found;
    if (acceptedAt !== null) return "used";
    if (expiresAt <= at) return "expired";
    return { ...invite, id: parseId(invite.id), tenantId: parseId(invite.tenantId) };
  });
}

const tenantOnly = (tenantId: Id<"Tenant">) => ({ tenantId, storeIds: null, staffId: null, terminalId: null });

export function findInvitee<Database extends Db>(db: Database, invite: Invite) {
  return withTenant(db, tenantOnly(invite.tenantId), async (tx) => {
    const [invitee] = await tx
      .select({ name: parties.displayName })
      .from(parties)
      .innerJoin(partyStaff, and(eq(partyStaff.tenantId, parties.tenantId), eq(partyStaff.partyId, parties.id)))
      .where(
        and(eq(parties.tenantId, invite.tenantId), eq(parties.id, invite.partyId), eq(partyStaff.status, "active")),
      );
    return invitee ?? null;
  });
}

const isUniqueViolation = (error: Error) =>
  error.cause instanceof Error && "code" in error.cause && error.cause.code === "23505";

// -----
// Claims the invite and links the login in one transaction, so a refused link
// leaves the invite usable. A login is one person at most in a tenant.
// -----
export async function acceptInvite<Database extends Db>(db: Database, invite: Invite, loginId: Id<"Login">, at: Date) {
  try {
    return await withTenant(db, tenantOnly(invite.tenantId), async (tx) => {
      const claimed = await tx
        .update(partyInvites)
        .set({ acceptedAt: at })
        .where(and(eq(partyInvites.tenantId, invite.tenantId), eq(partyInvites.id, invite.id), pendingAt(at)))
        .returning({ id: partyInvites.id });
      if (claimed.length === 0) return "used";
      await tx
        .update(partyPersons)
        .set({ loginId })
        .where(and(eq(partyPersons.tenantId, invite.tenantId), eq(partyPersons.partyId, invite.partyId)));
      return "accepted";
    });
  } catch (error) {
    if (error instanceof Error && isUniqueViolation(error)) return "login_in_use";
    throw error;
  }
}
