import { and, asc, eq, isNotNull, ne } from "drizzle-orm";

import type { Id } from "@repo/core";
import type { ChargeType } from "@repo/golf";

import type { Tx } from "../database.ts";
import { golfSkuChargeTypes } from "../schema/index.ts";

// -----
// A charge type that only one SKU holds moves from the SKU that had it.
// -----
export async function setSkuChargeType(
  tx: Tx,
  tenantId: Id<"Tenant">,
  skuId: string,
  chargeType: ChargeType | null,
): Promise<void> {
  if (chargeType === "lost_key") {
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

export async function listSkuChargeTypes(tx: Tx, tenantId: Id<"Tenant">) {
  return tx
    .select({ skuId: golfSkuChargeTypes.skuId, chargeType: golfSkuChargeTypes.chargeType })
    .from(golfSkuChargeTypes)
    .where(and(eq(golfSkuChargeTypes.tenantId, tenantId), isNotNull(golfSkuChargeTypes.chargeType)))
    .orderBy(asc(golfSkuChargeTypes.skuId));
}

export async function findLostKeySku(tx: Tx, tenantId: Id<"Tenant">) {
  const [found] = await tx
    .select({ skuId: golfSkuChargeTypes.skuId })
    .from(golfSkuChargeTypes)
    .where(and(eq(golfSkuChargeTypes.tenantId, tenantId), eq(golfSkuChargeTypes.chargeType, "lost_key")));
  return found?.skuId ?? null;
}
