import { and, asc, eq } from "drizzle-orm";

import type { Id } from "@repo/core";

import type { Tx } from "./database.ts";
import { golfPassports, golfRounds, posOrders } from "./schema/index.ts";

type Owned<Table extends { $inferInsert: object }> = Omit<Table["$inferInsert"], "tenantId">;

export type NewPassport = Owned<typeof golfPassports>;
export type NewRound = Omit<Owned<typeof golfRounds>, "state">;

// -----
// An order that already has its passport is left alone, so a resent open writes
// nothing.
// -----
export async function insertPassport(
  tx: Tx,
  tenantId: Id<"Tenant">,
  passport: NewPassport,
  round: Omit<NewRound, "orderId">,
): Promise<void> {
  const { orderId } = passport;
  await tx
    .insert(golfPassports)
    .values({ tenantId, ...passport })
    .onConflictDoNothing({ target: [golfPassports.tenantId, golfPassports.orderId] });
  await tx
    .insert(golfRounds)
    .values({ tenantId, orderId, ...round })
    .onConflictDoNothing({ target: [golfRounds.tenantId, golfRounds.orderId] });
}

const passportsOf = (tx: Tx) =>
  tx
    .select({
      orderId: golfPassports.orderId,
      number: golfPassports.number,
      paperSerial: golfPassports.paperSerial,
      playerId: posOrders.customerId,
      state: golfRounds.state,
      holes: golfRounds.holes,
      cartNumber: golfRounds.cartNumber,
      teeTime: golfRounds.teeTime,
      caddieId: golfRounds.caddieId,
    })
    .from(golfPassports)
    .innerJoin(posOrders, and(eq(posOrders.tenantId, golfPassports.tenantId), eq(posOrders.id, golfPassports.orderId)))
    .innerJoin(
      golfRounds,
      and(eq(golfRounds.tenantId, golfPassports.tenantId), eq(golfRounds.orderId, golfPassports.orderId)),
    );

const inStore = (tenantId: Id<"Tenant">, storeId: Id<"Store">) =>
  and(eq(golfPassports.tenantId, tenantId), eq(posOrders.storeId, storeId));

export async function findPassport(tx: Tx, tenantId: Id<"Tenant">, storeId: Id<"Store">, orderId: string) {
  const [passport] = await passportsOf(tx).where(and(inStore(tenantId, storeId), eq(golfPassports.orderId, orderId)));
  return passport ?? null;
}

export function listOpenPassports(tx: Tx, tenantId: Id<"Tenant">, storeId: Id<"Store">) {
  return passportsOf(tx)
    .where(and(inStore(tenantId, storeId), eq(posOrders.status, "open")))
    .orderBy(asc(golfPassports.number));
}

export async function setRoundCaddie(tx: Tx, tenantId: Id<"Tenant">, orderId: string, caddieId: string) {
  await tx
    .update(golfRounds)
    .set({ caddieId })
    .where(and(eq(golfRounds.tenantId, tenantId), eq(golfRounds.orderId, orderId)));
}

export type PassportRow = NonNullable<Awaited<ReturnType<typeof findPassport>>>;
