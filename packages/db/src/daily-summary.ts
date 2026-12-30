import { and, asc, eq, gte, lt, ne, sql } from "drizzle-orm";

import type { Id } from "@repo/core";

import type { Tx } from "./database.ts";
import {
  posAllocations,
  posCategories,
  posOrderLines,
  posOrders,
  posPayments,
  posProducts,
  posSkus,
  posTenderTypes,
} from "./schema/index.ts";

export function listStorePayments(tx: Tx, tenantId: Id<"Tenant">, storeId: string, from: Date, to: Date) {
  return tx
    .select({
      kind: posPayments.kind,
      amount: posPayments.amount,
      occurredAt: posPayments.occurredAt,
      tenderTypeId: posTenderTypes.id,
      tenderName: posTenderTypes.name,
      tip: sql<string>`coalesce(sum(${posAllocations.amount}), 0)`,
    })
    .from(posPayments)
    .innerJoin(
      posTenderTypes,
      and(eq(posTenderTypes.tenantId, posPayments.tenantId), eq(posTenderTypes.id, posPayments.tenderTypeId)),
    )
    .leftJoin(
      posAllocations,
      and(
        eq(posAllocations.tenantId, posPayments.tenantId),
        eq(posAllocations.paymentId, posPayments.id),
        eq(posAllocations.kind, "tip"),
      ),
    )
    .where(
      and(
        eq(posPayments.tenantId, tenantId),
        eq(posPayments.storeId, storeId),
        gte(posPayments.occurredAt, from),
        lt(posPayments.occurredAt, to),
      ),
    )
    .groupBy(posPayments.tenantId, posPayments.id, posTenderTypes.tenantId, posTenderTypes.id)
    .orderBy(asc(posTenderTypes.name), asc(posTenderTypes.id));
}

// -----
// A split share keeps its original line's `postedAt`, so it is read on that
// line's date.
// -----
export function listStoreSoldLines(tx: Tx, tenantId: Id<"Tenant">, storeId: string, from: Date, to: Date) {
  return tx
    .select({
      postedAt: posOrderLines.postedAt,
      quantity: posOrderLines.quantity,
      net: posOrderLines.net,
      orderStatus: posOrders.status,
      categoryId: posCategories.id,
      categoryName: posCategories.name,
    })
    .from(posOrderLines)
    .innerJoin(posOrders, and(eq(posOrders.tenantId, posOrderLines.tenantId), eq(posOrders.id, posOrderLines.orderId)))
    .innerJoin(posSkus, and(eq(posSkus.tenantId, posOrderLines.tenantId), eq(posSkus.id, posOrderLines.skuId)))
    .innerJoin(posProducts, and(eq(posProducts.tenantId, posSkus.tenantId), eq(posProducts.id, posSkus.productId)))
    .innerJoin(
      posCategories,
      and(eq(posCategories.tenantId, posProducts.tenantId), eq(posCategories.id, posProducts.categoryId)),
    )
    .where(
      and(
        eq(posOrderLines.tenantId, tenantId),
        eq(posOrders.storeId, storeId),
        eq(posOrderLines.status, "active"),
        ne(posOrders.status, "void"),
        gte(posOrderLines.postedAt, from),
        lt(posOrderLines.postedAt, to),
      ),
    )
    .orderBy(asc(posCategories.name), asc(posCategories.id));
}
