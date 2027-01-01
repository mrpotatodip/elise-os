import { and, asc, eq, isNull, sql } from "drizzle-orm";

import type { Id } from "@repo/core";

import type { Tx } from "../database.ts";
import { golfBagDrops } from "../schema/index.ts";

export type NewBagDrop = Pick<
  typeof golfBagDrops.$inferInsert,
  "id" | "storeId" | "bagTag" | "clubs" | "takenBy" | "takenAt"
>;

// -----
// A bag drop ID already used is left alone, so a resent one writes nothing.
// -----
export async function insertBagDrop(tx: Tx, tenantId: Id<"Tenant">, drop: NewBagDrop): Promise<void> {
  await tx
    .insert(golfBagDrops)
    .values({ tenantId, ...drop })
    .onConflictDoNothing({ target: [golfBagDrops.tenantId, golfBagDrops.id] });
}

export async function findBagDrop(tx: Tx, tenantId: Id<"Tenant">, id: string) {
  const [drop] = await tx
    .select()
    .from(golfBagDrops)
    .where(and(eq(golfBagDrops.tenantId, tenantId), eq(golfBagDrops.id, id)));
  return drop ?? null;
}

// -----
// The bags of a store that are not released, the longest waiting first.
// -----
export function listHeldBagDrops(tx: Tx, tenantId: Id<"Tenant">, storeId: string) {
  return tx
    .select({
      id: golfBagDrops.id,
      bagTag: golfBagDrops.bagTag,
      clubs: golfBagDrops.clubs,
      takenBy: golfBagDrops.takenBy,
      takenAt: golfBagDrops.takenAt,
    })
    .from(golfBagDrops)
    .where(and(eq(golfBagDrops.tenantId, tenantId), eq(golfBagDrops.storeId, storeId), isNull(golfBagDrops.releasedAt)))
    .orderBy(asc(golfBagDrops.takenAt), sql`${golfBagDrops.id}`);
}
