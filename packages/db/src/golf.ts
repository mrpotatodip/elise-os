import { and, asc, eq, inArray, ne, or, sql } from "drizzle-orm";

import type { Id } from "@repo/core";

import type { Tx } from "./database.ts";
import { releaseExternalId } from "./orders.ts";
import { golfPassports, golfRounds, posOrders } from "./schema/index.ts";
import { withLines } from "./terminal-copy.ts";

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

const roundUnderway = inArray(golfRounds.state, ["checked_in", "started"]);

// -----
// A paid passport stays with the desk until its round ends.
// -----
const paidUnderway = and(eq(posOrders.status, "paid"), roundUnderway);

export function listActivePassports(tx: Tx, tenantId: Id<"Tenant">, storeId: Id<"Store">) {
  return passportsOf(tx)
    .where(and(inStore(tenantId, storeId), or(eq(posOrders.status, "open"), paidUnderway)))
    .orderBy(asc(golfPassports.number));
}

export async function setRoundCaddie(tx: Tx, tenantId: Id<"Tenant">, orderId: string, caddieId: string) {
  await tx
    .update(golfRounds)
    .set({ caddieId })
    .where(and(eq(golfRounds.tenantId, tenantId), eq(golfRounds.orderId, orderId)));
}

// -----
// The paid orders of those passports, with their lines.
// -----
export async function listPaidPassportOrders(tx: Tx, tenantId: Id<"Tenant">, storeId: Id<"Store">) {
  const rows = await tx
    .select({ order: posOrders })
    .from(posOrders)
    .innerJoin(golfRounds, and(eq(golfRounds.tenantId, posOrders.tenantId), eq(golfRounds.orderId, posOrders.id)))
    .where(and(eq(posOrders.tenantId, tenantId), eq(posOrders.storeId, storeId), paidUnderway))
    .orderBy(asc(posOrders.openedAt), asc(posOrders.id));
  const orders = rows.map((row) => row.order);
  return withLines(tx, tenantId, orders);
}

// -----
// The one place a round changes state: an ended round gives its bag tag back
// (ADR 0031).
// -----
export async function setRoundState(
  tx: Tx,
  tenantId: Id<"Tenant">,
  orderId: string,
  state: (typeof golfRounds.$inferSelect)["state"],
): Promise<void> {
  const round = and(eq(golfRounds.tenantId, tenantId), eq(golfRounds.orderId, orderId));
  await tx.update(golfRounds).set({ state }).where(round);
  if (state !== "checked_in" && state !== "started") await releaseExternalId(tx, tenantId, orderId);
}

// -----
// The passport of another order that holds the bag tag, at any store of the
// tenant.
// -----
export async function findBagTagHolder(tx: Tx, tenantId: Id<"Tenant">, bagTag: string, orderId: string) {
  const [holder] = await passportsOf(tx).where(
    and(
      eq(golfPassports.tenantId, tenantId),
      ne(golfPassports.orderId, orderId),
      sql`lower(${posOrders.externalId}) = lower(${bagTag})`,
      or(eq(posOrders.status, "open"), eq(posOrders.externalIdHeld, true)),
    ),
  );
  return holder ?? null;
}

export type PassportRow = NonNullable<Awaited<ReturnType<typeof findPassport>>>;
