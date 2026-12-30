import { and, asc, eq } from "drizzle-orm";

import type { Id } from "@repo/core";

import type { Tx } from "./database.ts";
import { posTenderTypes } from "./schema/index.ts";

export type NewTenderType = Omit<typeof posTenderTypes.$inferInsert, "tenantId">;

const columns = {
  id: posTenderTypes.id,
  key: posTenderTypes.key,
  name: posTenderTypes.name,
  kind: posTenderTypes.kind,
  opensDrawer: posTenderTypes.opensDrawer,
  needsReference: posTenderTypes.needsReference,
  givesChange: posTenderTypes.givesChange,
  takesTips: posTenderTypes.takesTips,
};

export async function insertTenderType(tx: Tx, tenantId: Id<"Tenant">, tenderType: NewTenderType): Promise<void> {
  await tx.insert(posTenderTypes).values({ tenantId, ...tenderType });
}

export function listTenderTypes(tx: Tx, tenantId: Id<"Tenant">) {
  return tx
    .select(columns)
    .from(posTenderTypes)
    .where(eq(posTenderTypes.tenantId, tenantId))
    .orderBy(asc(posTenderTypes.name));
}

export async function findTenderType(tx: Tx, tenantId: Id<"Tenant">, tenderTypeId: string) {
  const [tenderType] = await tx
    .select(columns)
    .from(posTenderTypes)
    .where(and(eq(posTenderTypes.tenantId, tenantId), eq(posTenderTypes.id, tenderTypeId)));
  return tenderType ?? null;
}
