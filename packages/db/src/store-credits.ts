import type { Id } from "@repo/core";

import type { Tx } from "./database.ts";
import { posStoreCreditMovements, posStoreCredits } from "./schema/index.ts";

export type NewStoreCredit = Omit<typeof posStoreCredits.$inferInsert, "tenantId">;
export type NewStoreCreditMovement = Omit<typeof posStoreCreditMovements.$inferInsert, "tenantId">;

export async function insertStoreCredit(
  tx: Tx,
  tenantId: Id<"Tenant">,
  credit: NewStoreCredit,
  movement: NewStoreCreditMovement,
): Promise<void> {
  await tx.insert(posStoreCredits).values({ tenantId, ...credit });
  await tx.insert(posStoreCreditMovements).values({ tenantId, ...movement });
}
