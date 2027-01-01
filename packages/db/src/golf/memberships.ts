import { and, asc, eq, sql } from "drizzle-orm";

import type { Id } from "@repo/core";

import type { Tx } from "../database.ts";
import { golfMemberships, parties } from "../schema/index.ts";

export type NewMembership = Pick<typeof golfMemberships.$inferInsert, "id" | "partyId" | "number">;

const membershipsOf = (tx: Tx) =>
  tx
    .select({
      id: golfMemberships.id,
      partyId: golfMemberships.partyId,
      name: parties.displayName,
      number: golfMemberships.number,
      status: golfMemberships.status,
    })
    .from(golfMemberships)
    .innerJoin(parties, and(eq(parties.tenantId, golfMemberships.tenantId), eq(parties.id, golfMemberships.partyId)));

export function listMemberships(tx: Tx, tenantId: Id<"Tenant">) {
  return membershipsOf(tx)
    .where(eq(golfMemberships.tenantId, tenantId))
    .orderBy(asc(golfMemberships.number), asc(golfMemberships.id));
}

export function listActiveMemberNumbers(tx: Tx, tenantId: Id<"Tenant">) {
  return tx
    .select({ partyId: golfMemberships.partyId, number: golfMemberships.number })
    .from(golfMemberships)
    .where(and(eq(golfMemberships.tenantId, tenantId), eq(golfMemberships.status, "active")))
    .orderBy(asc(golfMemberships.number), asc(golfMemberships.id));
}

export async function findMembership(tx: Tx, tenantId: Id<"Tenant">, id: string) {
  const [membership] = await membershipsOf(tx).where(
    and(eq(golfMemberships.tenantId, tenantId), eq(golfMemberships.id, id)),
  );
  return membership ?? null;
}

// -----
// Whatever the case of the number, and whether the membership has ended.
// -----
export async function findMembershipByNumber(tx: Tx, tenantId: Id<"Tenant">, number: string) {
  const [membership] = await membershipsOf(tx).where(
    and(eq(golfMemberships.tenantId, tenantId), sql`lower(${golfMemberships.number}) = lower(${number})`),
  );
  return membership ?? null;
}

export async function insertMembership(tx: Tx, tenantId: Id<"Tenant">, membership: NewMembership): Promise<void> {
  await tx.insert(golfMemberships).values({ tenantId, ...membership });
}

export async function endMembership(tx: Tx, tenantId: Id<"Tenant">, id: string): Promise<void> {
  await tx
    .update(golfMemberships)
    .set({ status: "ended" })
    .where(and(eq(golfMemberships.tenantId, tenantId), eq(golfMemberships.id, id)));
}
