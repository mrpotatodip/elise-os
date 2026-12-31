import { and, asc, eq, isNull } from "drizzle-orm";

import type { Id } from "@repo/core";

import type { Tx } from "./database.ts";
import { posOrders, posShifts, tenantTerminals } from "./schema/index.ts";

// -----
// What keeps the POS from being switched off, at any store of the tenant. It
// runs as elise_platform, so each query names the tenant.
// -----
export async function listUnfinishedPosWork(tx: Tx, tenantId: Id<"Tenant">): Promise<string[]> {
  const orders = await tx
    .select({ number: posOrders.number })
    .from(posOrders)
    .where(and(eq(posOrders.tenantId, tenantId), eq(posOrders.status, "open")))
    .orderBy(asc(posOrders.number));
  const shifts = await tx
    .select({ code: tenantTerminals.code })
    .from(posShifts)
    .innerJoin(
      tenantTerminals,
      and(eq(tenantTerminals.tenantId, posShifts.tenantId), eq(tenantTerminals.id, posShifts.terminalId)),
    )
    .where(and(eq(posShifts.tenantId, tenantId), isNull(posShifts.closedAt)))
    .orderBy(asc(tenantTerminals.code));
  return [
    ...orders.map((order) => `open order ${order.number}`),
    ...shifts.map((shift) => `open shift on terminal ${shift.code}`),
  ];
}
