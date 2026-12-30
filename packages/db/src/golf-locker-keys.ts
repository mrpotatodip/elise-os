import { and, desc, eq, inArray, ne, sql } from "drizzle-orm";

import type { Id } from "@repo/core";

import type { Tx } from "./database.ts";
import { golfLockerKeys, golfSkuChargeTypes } from "./schema/index.ts";

export type NewLockerKey = Pick<
  typeof golfLockerKeys.$inferInsert,
  "id" | "orderId" | "keyNumber" | "issuedBy" | "issuedAt"
>;

type Closing = { readonly status: "returned" | "lost"; readonly closedBy: string; readonly closedAt: Date };

// -----
// A loan ID already used is left alone, so a resent loan writes nothing.
// -----
export async function insertLockerKey(tx: Tx, tenantId: Id<"Tenant">, loan: NewLockerKey): Promise<void> {
  await tx
    .insert(golfLockerKeys)
    .values({ tenantId, ...loan })
    .onConflictDoNothing({ target: [golfLockerKeys.tenantId, golfLockerKeys.id] });
}

const loanOf = (tenantId: Id<"Tenant">, loanId: string) =>
  and(eq(golfLockerKeys.tenantId, tenantId), eq(golfLockerKeys.id, loanId));

export async function findLockerKey(tx: Tx, tenantId: Id<"Tenant">, loanId: string) {
  const [loan] = await tx.select().from(golfLockerKeys).where(loanOf(tenantId, loanId));
  return loan ?? null;
}

export async function closeLockerKey(tx: Tx, tenantId: Id<"Tenant">, loanId: string, closing: Closing): Promise<void> {
  await tx.update(golfLockerKeys).set(closing).where(loanOf(tenantId, loanId));
}

// -----
// The key that is out comes first, then the latest one.
// -----
export function listLockerKeys(tx: Tx, tenantId: Id<"Tenant">, orderIds: readonly string[]) {
  return tx
    .select()
    .from(golfLockerKeys)
    .where(and(eq(golfLockerKeys.tenantId, tenantId), inArray(golfLockerKeys.orderId, [...orderIds])))
    .orderBy(sql`${golfLockerKeys.status} = 'out' desc`, desc(golfLockerKeys.issuedAt), desc(golfLockerKeys.id));
}

// -----
// A charge type that only one SKU holds moves from the SKU that had it.
// -----
export async function setSkuChargeType(tx: Tx, tenantId: Id<"Tenant">, skuId: string, chargeType: "lost_key" | null) {
  if (chargeType !== null) {
    await tx
      .update(golfSkuChargeTypes)
      .set({ chargeType: null })
      .where(
        and(
          eq(golfSkuChargeTypes.tenantId, tenantId),
          eq(golfSkuChargeTypes.chargeType, chargeType),
          ne(golfSkuChargeTypes.skuId, skuId),
        ),
      );
  }
  await tx
    .insert(golfSkuChargeTypes)
    .values({ tenantId, skuId, chargeType })
    .onConflictDoUpdate({ target: [golfSkuChargeTypes.tenantId, golfSkuChargeTypes.skuId], set: { chargeType } });
}

export async function findLostKeySku(tx: Tx, tenantId: Id<"Tenant">) {
  const [found] = await tx
    .select({ skuId: golfSkuChargeTypes.skuId })
    .from(golfSkuChargeTypes)
    .where(and(eq(golfSkuChargeTypes.tenantId, tenantId), eq(golfSkuChargeTypes.chargeType, "lost_key")));
  return found?.skuId ?? null;
}
