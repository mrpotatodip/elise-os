import { and, asc, eq, isNull, or, sql } from "drizzle-orm";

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
// Gives a waiting bag to a passport, or answers false when another passport has
// it. The same passport may take it again, as a resent request does.
// -----
export async function takeBagDrop(tx: Tx, tenantId: Id<"Tenant">, id: string, orderId: string): Promise<boolean> {
  const taken = await tx
    .update(golfBagDrops)
    .set({ passportOrderId: orderId })
    .where(
      and(
        eq(golfBagDrops.tenantId, tenantId),
        eq(golfBagDrops.id, id),
        isNull(golfBagDrops.releasedAt),
        or(isNull(golfBagDrops.passportOrderId), eq(golfBagDrops.passportOrderId, orderId)),
      ),
    )
    .returning({ id: golfBagDrops.id });
  return taken.length > 0;
}

export type BagRelease = { readonly releasedAt: Date; readonly releasedBy: string; readonly releasedClubs: number };

// -----
// A released bag is left alone. The passport is the one whose bag it turned out
// to be, or null for a bag with none.
// -----
export async function releaseBagDrop(
  tx: Tx,
  tenantId: Id<"Tenant">,
  id: string,
  release: BagRelease & { readonly passportOrderId: string | null },
): Promise<void> {
  await tx
    .update(golfBagDrops)
    .set(release)
    .where(and(eq(golfBagDrops.tenantId, tenantId), eq(golfBagDrops.id, id), isNull(golfBagDrops.releasedAt)));
}

// -----
// The tags of the bags not yet released, at any store of the tenant. It runs as
// elise_platform, so it names the tenant.
// -----
export function listUnreleasedBagTags(tx: Tx, tenantId: Id<"Tenant">) {
  return tx
    .select({ bagTag: golfBagDrops.bagTag })
    .from(golfBagDrops)
    .where(and(eq(golfBagDrops.tenantId, tenantId), isNull(golfBagDrops.releasedAt)))
    .orderBy(asc(golfBagDrops.bagTag));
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
      passportOrderId: golfBagDrops.passportOrderId,
    })
    .from(golfBagDrops)
    .where(and(eq(golfBagDrops.tenantId, tenantId), eq(golfBagDrops.storeId, storeId), isNull(golfBagDrops.releasedAt)))
    .orderBy(asc(golfBagDrops.takenAt), sql`${golfBagDrops.id}`);
}
