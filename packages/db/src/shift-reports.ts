import { and, asc, eq, gte, lt } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import type { Id } from "@repo/core";

import type { Tx } from "./database.ts";
import { parties, posShifts, tenantStores, tenantTerminals } from "./schema/index.ts";

const opener = alias(parties, "opener");
const closer = alias(parties, "closer");

const reportRows = (tx: Tx) =>
  tx
    .select({
      id: posShifts.id,
      storeId: posShifts.storeId,
      terminalCode: tenantTerminals.code,
      openedByName: opener.displayName,
      openedAt: posShifts.openedAt,
      timezone: tenantStores.timezone,
      openingFloat: posShifts.openingFloat,
      closedByName: closer.displayName,
      closedAt: posShifts.closedAt,
      countedCash: posShifts.countedCash,
      expectedCash: posShifts.expectedCash,
      variance: posShifts.variance,
      reason: posShifts.closeReason,
    })
    .from(posShifts)
    .innerJoin(
      tenantTerminals,
      and(eq(tenantTerminals.tenantId, posShifts.tenantId), eq(tenantTerminals.id, posShifts.terminalId)),
    )
    .innerJoin(tenantStores, and(eq(tenantStores.tenantId, posShifts.tenantId), eq(tenantStores.id, posShifts.storeId)))
    .innerJoin(opener, and(eq(opener.tenantId, posShifts.tenantId), eq(opener.id, posShifts.openedBy)))
    .leftJoin(closer, and(eq(closer.tenantId, posShifts.tenantId), eq(closer.id, posShifts.closedBy)));

export type ShiftReportRow = Awaited<ReturnType<typeof reportRows>>[number];

export function listShiftsOpenedBetween(tx: Tx, tenantId: Id<"Tenant">, storeId: string, from: Date, to: Date) {
  return reportRows(tx)
    .where(
      and(
        eq(posShifts.tenantId, tenantId),
        eq(posShifts.storeId, storeId),
        gte(posShifts.openedAt, from),
        lt(posShifts.openedAt, to),
      ),
    )
    .orderBy(asc(posShifts.openedAt), asc(posShifts.id));
}

export async function findShiftReport(tx: Tx, tenantId: Id<"Tenant">, shiftId: string) {
  const [row] = await reportRows(tx).where(and(eq(posShifts.tenantId, tenantId), eq(posShifts.id, shiftId)));
  return row ?? null;
}
