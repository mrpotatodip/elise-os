import { and, desc, eq, inArray, sql } from "drizzle-orm";

import type { Id } from "@repo/core";

import type { Tx } from "../database.ts";
import { golfLockerKeys } from "../schema/index.ts";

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
