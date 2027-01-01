import { and, asc, eq, inArray, sql } from "drizzle-orm";

import type { Id } from "@repo/core";
import { ROUND_FEE_TYPES, type RoundFeeType } from "@repo/golf";

import type { Tx } from "../database.ts";
import { golfRoundLines, golfRounds, golfSkuChargeTypes, posOrderLines, posOrders } from "../schema/index.ts";

type LinesToJoin = { readonly orderIds: readonly string[]; readonly lineIds: readonly string[] };

export async function joinRoundLines(
  tx: Tx,
  tenantId: Id<"Tenant">,
  { orderIds, lineIds }: LinesToJoin,
): Promise<void> {
  const fees = tx
    .select({
      tenantId: posOrderLines.tenantId,
      lineId: posOrderLines.id,
      orderId: golfRounds.orderId,
      chargeType: sql<RoundFeeType>`${golfSkuChargeTypes.chargeType}`.as("charge_type"),
    })
    .from(posOrderLines)
    .innerJoin(
      golfSkuChargeTypes,
      and(
        eq(golfSkuChargeTypes.tenantId, posOrderLines.tenantId),
        eq(golfSkuChargeTypes.skuId, posOrderLines.skuId),
        inArray(golfSkuChargeTypes.chargeType, [...ROUND_FEE_TYPES]),
      ),
    )
    .innerJoin(
      golfRounds,
      and(eq(golfRounds.tenantId, posOrderLines.tenantId), inArray(golfRounds.orderId, [...orderIds])),
    )
    .where(and(eq(posOrderLines.tenantId, tenantId), inArray(posOrderLines.id, [...lineIds])));
  await tx.insert(golfRoundLines).select(fees).onConflictDoNothing();
}

export function listCancelledRoundsOfLines(tx: Tx, tenantId: Id<"Tenant">, lineIds: readonly string[]) {
  return tx
    .selectDistinct({ orderId: golfRounds.orderId })
    .from(golfRoundLines)
    .innerJoin(
      golfRounds,
      and(eq(golfRounds.tenantId, golfRoundLines.tenantId), eq(golfRounds.orderId, golfRoundLines.orderId)),
    )
    .where(
      and(
        eq(golfRoundLines.tenantId, tenantId),
        inArray(golfRoundLines.lineId, [...lineIds]),
        eq(golfRounds.state, "cancelled"),
      ),
    );
}

export async function copyRoundLine(tx: Tx, tenantId: Id<"Tenant">, fromLineId: string, toLineId: string) {
  const [line] = await tx
    .select()
    .from(golfRoundLines)
    .where(and(eq(golfRoundLines.tenantId, tenantId), eq(golfRoundLines.lineId, fromLineId)));
  if (line !== undefined) await tx.insert(golfRoundLines).values({ ...line, lineId: toLineId });
}

export function listOpenRoundLines(tx: Tx, tenantId: Id<"Tenant">, roundOrderId: string) {
  return tx
    .select({ lineId: posOrderLines.id, orderId: posOrderLines.orderId })
    .from(golfRoundLines)
    .innerJoin(
      posOrderLines,
      and(eq(posOrderLines.tenantId, golfRoundLines.tenantId), eq(posOrderLines.id, golfRoundLines.lineId)),
    )
    .innerJoin(posOrders, and(eq(posOrders.tenantId, posOrderLines.tenantId), eq(posOrders.id, posOrderLines.orderId)))
    .where(
      and(
        eq(golfRoundLines.tenantId, tenantId),
        eq(golfRoundLines.orderId, roundOrderId),
        eq(posOrderLines.status, "active"),
        eq(posOrders.status, "open"),
      ),
    );
}

export function listRoundLines(tx: Tx, tenantId: Id<"Tenant">, roundOrderIds: readonly string[]) {
  return tx
    .select({
      orderId: golfRoundLines.orderId,
      lineId: golfRoundLines.lineId,
      chargeType: golfRoundLines.chargeType,
      status: posOrderLines.status,
      orderStatus: posOrders.status,
    })
    .from(golfRoundLines)
    .innerJoin(
      posOrderLines,
      and(eq(posOrderLines.tenantId, golfRoundLines.tenantId), eq(posOrderLines.id, golfRoundLines.lineId)),
    )
    .innerJoin(posOrders, and(eq(posOrders.tenantId, posOrderLines.tenantId), eq(posOrders.id, posOrderLines.orderId)))
    .where(and(eq(golfRoundLines.tenantId, tenantId), inArray(golfRoundLines.orderId, [...roundOrderIds])))
    .orderBy(asc(posOrderLines.postedAt), asc(posOrderLines.id));
}
