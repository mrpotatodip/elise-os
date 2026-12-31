import { and, asc, eq } from "drizzle-orm";

import type { Id } from "@repo/core";

import type { Tx } from "../database.ts";
import { golfCaddies, parties } from "../schema/index.ts";

export type NewCaddie = Pick<typeof golfCaddies.$inferInsert, "partyId" | "number">;
export type CaddieChange = { number?: string; status?: "active" | "ended" };

const caddiesOf = (tx: Tx) =>
  tx
    .select({
      id: golfCaddies.partyId,
      name: parties.displayName,
      number: golfCaddies.number,
      status: golfCaddies.status,
    })
    .from(golfCaddies)
    .innerJoin(parties, and(eq(parties.tenantId, golfCaddies.tenantId), eq(parties.id, golfCaddies.partyId)));

export async function findCaddie(tx: Tx, tenantId: Id<"Tenant">, partyId: string) {
  const [caddie] = await caddiesOf(tx).where(and(eq(golfCaddies.tenantId, tenantId), eq(golfCaddies.partyId, partyId)));
  return caddie ?? null;
}

export function listCaddies(tx: Tx, tenantId: Id<"Tenant">) {
  return caddiesOf(tx)
    .where(eq(golfCaddies.tenantId, tenantId))
    .orderBy(asc(golfCaddies.number), asc(golfCaddies.partyId));
}

export async function insertCaddie(tx: Tx, tenantId: Id<"Tenant">, caddie: NewCaddie): Promise<void> {
  await tx.insert(golfCaddies).values({ tenantId, ...caddie });
}

export async function updateCaddie(tx: Tx, tenantId: Id<"Tenant">, partyId: string, change: CaddieChange) {
  if (Object.keys(change).length === 0) return;
  await tx
    .update(golfCaddies)
    .set(change)
    .where(and(eq(golfCaddies.tenantId, tenantId), eq(golfCaddies.partyId, partyId)));
}
