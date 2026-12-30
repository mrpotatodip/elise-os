import { and, asc, eq, gte, inArray, lt, ne } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import type { Id } from "@repo/core";

import type { Tx } from "./database.ts";
import {
  golfCaddies,
  golfOutlets,
  golfOutletTerminals,
  golfPassports,
  golfRoundLines,
  golfRounds,
  parties,
  posAllocations,
  posOrderLines,
  posOrders,
  posPayments,
} from "./schema/index.ts";

const player = alias(parties, "player");
const opener = alias(parties, "opener");

// -----
// An active line of the store's orders that are not void. Voiding a whole order
// leaves its lines active.
// -----
const soldInStore = (storeId: string, from: Date, to: Date) => [
  eq(posOrders.storeId, storeId),
  ne(posOrders.status, "void"),
  eq(posOrderLines.status, "active"),
  gte(posOrderLines.postedAt, from),
  lt(posOrderLines.postedAt, to),
];

export function listStorePassports(tx: Tx, tenantId: Id<"Tenant">, storeId: string, from: Date, to: Date) {
  return tx
    .select({
      orderId: golfPassports.orderId,
      number: golfPassports.number,
      paperSerial: golfPassports.paperSerial,
      playerName: player.displayName,
      status: posOrders.status,
      roundState: golfRounds.state,
      openedAt: posOrders.openedAt,
      checkedInBy: opener.displayName,
    })
    .from(golfPassports)
    .innerJoin(posOrders, and(eq(posOrders.tenantId, golfPassports.tenantId), eq(posOrders.id, golfPassports.orderId)))
    .innerJoin(
      golfRounds,
      and(eq(golfRounds.tenantId, golfPassports.tenantId), eq(golfRounds.orderId, golfPassports.orderId)),
    )
    .innerJoin(player, and(eq(player.tenantId, posOrders.tenantId), eq(player.id, posOrders.customerId)))
    .innerJoin(opener, and(eq(opener.tenantId, posOrders.tenantId), eq(opener.id, posOrders.openedBy)))
    .where(
      and(
        eq(golfPassports.tenantId, tenantId),
        eq(posOrders.storeId, storeId),
        gte(posOrders.openedAt, from),
        lt(posOrders.openedAt, to),
      ),
    )
    .orderBy(asc(posOrders.openedAt), asc(golfPassports.number));
}

// -----
// The orders linked to any of these.
// -----
export function listOrdersLinkedTo(tx: Tx, tenantId: Id<"Tenant">, orderIds: readonly string[]) {
  return tx
    .select({ id: posOrders.id, linkedOrderId: posOrders.linkedOrderId, status: posOrders.status })
    .from(posOrders)
    .where(and(eq(posOrders.tenantId, tenantId), inArray(posOrders.linkedOrderId, [...orderIds])));
}

// -----
// The staff who took each charge on these orders, the latest charge last.
// -----
export function listOrderChargeTakers(tx: Tx, tenantId: Id<"Tenant">, orderIds: readonly string[]) {
  return tx
    .select({ orderId: posAllocations.orderId, takenBy: parties.displayName })
    .from(posAllocations)
    .innerJoin(
      posPayments,
      and(eq(posPayments.tenantId, posAllocations.tenantId), eq(posPayments.id, posAllocations.paymentId)),
    )
    .innerJoin(parties, and(eq(parties.tenantId, posPayments.tenantId), eq(parties.id, posPayments.enteredBy)))
    .where(
      and(
        eq(posAllocations.tenantId, tenantId),
        eq(posAllocations.kind, "charge"),
        inArray(posAllocations.orderId, [...orderIds]),
      ),
    )
    .orderBy(asc(posPayments.occurredAt), asc(posPayments.id));
}

// -----
// The fee is the one the round line was sold as, on whichever order the line is
// now, and the caddie is its round's.
// -----
export function listStoreCaddieFeeLines(tx: Tx, tenantId: Id<"Tenant">, storeId: string, from: Date, to: Date) {
  return tx
    .select({
      postedAt: posOrderLines.postedAt,
      net: posOrderLines.net,
      caddieId: golfRounds.caddieId,
      number: golfCaddies.number,
      name: parties.displayName,
    })
    .from(golfRoundLines)
    .innerJoin(
      posOrderLines,
      and(eq(posOrderLines.tenantId, golfRoundLines.tenantId), eq(posOrderLines.id, golfRoundLines.lineId)),
    )
    .innerJoin(posOrders, and(eq(posOrders.tenantId, posOrderLines.tenantId), eq(posOrders.id, posOrderLines.orderId)))
    .innerJoin(
      golfRounds,
      and(eq(golfRounds.tenantId, golfRoundLines.tenantId), eq(golfRounds.orderId, golfRoundLines.orderId)),
    )
    .leftJoin(
      golfCaddies,
      and(eq(golfCaddies.tenantId, golfRounds.tenantId), eq(golfCaddies.partyId, golfRounds.caddieId)),
    )
    .leftJoin(parties, and(eq(parties.tenantId, golfCaddies.tenantId), eq(parties.id, golfCaddies.partyId)))
    .where(
      and(
        eq(golfRoundLines.tenantId, tenantId),
        eq(golfRoundLines.chargeType, "caddie"),
        ...soldInStore(storeId, from, to),
      ),
    );
}

// -----
// A line counts for the outlet its posting terminal is in today (ADR 0034).
// -----
export function listStoreOutletLines(tx: Tx, tenantId: Id<"Tenant">, storeId: string, from: Date, to: Date) {
  return tx
    .select({
      postedAt: posOrderLines.postedAt,
      net: posOrderLines.net,
      outletId: golfOutlets.id,
      name: golfOutlets.name,
    })
    .from(posOrderLines)
    .innerJoin(posOrders, and(eq(posOrders.tenantId, posOrderLines.tenantId), eq(posOrders.id, posOrderLines.orderId)))
    .leftJoin(
      golfOutletTerminals,
      and(
        eq(golfOutletTerminals.tenantId, posOrderLines.tenantId),
        eq(golfOutletTerminals.terminalId, posOrderLines.terminalId),
      ),
    )
    .leftJoin(
      golfOutlets,
      and(eq(golfOutlets.tenantId, golfOutletTerminals.tenantId), eq(golfOutlets.id, golfOutletTerminals.outletId)),
    )
    .where(and(eq(posOrderLines.tenantId, tenantId), ...soldInStore(storeId, from, to)));
}
