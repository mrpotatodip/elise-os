import { and, asc, eq, inArray, sql, sum } from "drizzle-orm";

import type { Id } from "@repo/core";

import type { Tx } from "./database.ts";
import { posAllocations, posPayments, posTenderTypes } from "./schema/index.ts";

export type NewPayment = Omit<typeof posPayments.$inferInsert, "tenantId">;
export type NewAllocation = Omit<typeof posAllocations.$inferInsert, "tenantId" | "paymentId">;

export async function insertPayment(
  tx: Tx,
  tenantId: Id<"Tenant">,
  payment: NewPayment,
  allocations: readonly NewAllocation[],
): Promise<void> {
  await tx.insert(posPayments).values({ tenantId, ...payment });
  if (allocations.length === 0) return;
  const rows = allocations.map((allocation) => ({ tenantId, ...allocation, paymentId: payment.id }));
  await tx.insert(posAllocations).values(rows);
}

export async function findPayment(tx: Tx, tenantId: Id<"Tenant">, paymentId: string) {
  const [payment] = await tx
    .select()
    .from(posPayments)
    .where(and(eq(posPayments.tenantId, tenantId), eq(posPayments.id, paymentId)));
  if (payment === undefined) return null;
  const allocations = await tx
    .select({ orderId: posAllocations.orderId, kind: posAllocations.kind, amount: posAllocations.amount })
    .from(posAllocations)
    .where(and(eq(posAllocations.tenantId, tenantId), eq(posAllocations.paymentId, paymentId)))
    .orderBy(asc(posAllocations.orderId), asc(posAllocations.kind));
  return { ...payment, allocations };
}

const onOrder = (tenantId: Id<"Tenant">, orderId: string) =>
  and(eq(posAllocations.tenantId, tenantId), eq(posAllocations.orderId, orderId));

// -----
// An order with any allocation has money on it: it is never voided, and its
// lines are no longer changed.
// -----
export async function orderHasAllocation(tx: Tx, tenantId: Id<"Tenant">, orderId: string): Promise<boolean> {
  const found = await tx
    .select({ paymentId: posAllocations.paymentId })
    .from(posAllocations)
    .where(onOrder(tenantId, orderId))
    .limit(1);
  return found.length > 0;
}

export async function sumOrderCharges(tx: Tx, tenantId: Id<"Tenant">, orderId: string): Promise<number> {
  const [row] = await tx
    .select({ charged: sum(posAllocations.amount) })
    .from(posAllocations)
    .where(and(onOrder(tenantId, orderId), eq(posAllocations.kind, "charge")));
  return Number(row?.charged ?? 0);
}

export async function sumChargesByOrder(tx: Tx, tenantId: Id<"Tenant">, orderIds: readonly string[]) {
  if (orderIds.length === 0) return new Map<string, number>();
  const rows = await tx
    .select({ orderId: posAllocations.orderId, charged: sum(posAllocations.amount) })
    .from(posAllocations)
    .where(
      and(
        eq(posAllocations.tenantId, tenantId),
        inArray(posAllocations.orderId, [...orderIds]),
        eq(posAllocations.kind, "charge"),
      ),
    )
    .groupBy(posAllocations.orderId);
  return new Map(rows.map((row) => [row.orderId, Number(row.charged ?? 0)]));
}

// -----
// What a shift's payments on cash tenders moved, by the kind of payment, signed.
// -----
export async function sumShiftCash(tx: Tx, tenantId: Id<"Tenant">, shiftId: string) {
  const rows = await tx
    .select({ kind: posPayments.kind, moved: sql<string>`sum(${posPayments.amount})` })
    .from(posPayments)
    .innerJoin(
      posTenderTypes,
      and(eq(posTenderTypes.tenantId, posPayments.tenantId), eq(posTenderTypes.id, posPayments.tenderTypeId)),
    )
    .where(and(eq(posPayments.tenantId, tenantId), eq(posPayments.shiftId, shiftId), eq(posTenderTypes.kind, "cash")))
    .groupBy(posPayments.kind);
  const moved = (kind: (typeof rows)[number]["kind"]) => Number(rows.find((row) => row.kind === kind)?.moved ?? 0);
  // -----
  // A deposit is money a sale took and could not allocate, so it is in the
  // drawer with the sales.
  // -----
  return { sale: moved("sale") + moved("deposit"), paidIn: moved("paid_in"), payout: moved("payout") };
}
