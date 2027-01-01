import { and, asc, eq, inArray, isNull, ne, or, sql } from "drizzle-orm";

import type { Id } from "@repo/core";

import type { Tx } from "../database.ts";
import { releaseExternalId } from "../orders.ts";
import { golfBagDrops, golfLockerKeys, golfPassports, golfRounds, posOrders } from "../schema/index.ts";
import { withLines } from "../terminal-copy.ts";
import { listUnreleasedBagTags } from "./bag-drops.ts";

type Owned<Table extends { $inferInsert: object }> = Omit<Table["$inferInsert"], "tenantId">;

export type NewPassport = Owned<typeof golfPassports>;
export type NewRound = Omit<Owned<typeof golfRounds>, "state" | "holesPlayed" | "rating">;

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
      holesPlayed: golfRounds.holesPlayed,
      rating: golfRounds.rating,
      bag: sql<"none" | "held" | "released">`case
        when ${golfBagDrops.id} is null then 'none'
        when ${golfBagDrops.releasedAt} is null then 'held'
        else 'released'
      end`,
    })
    .from(golfPassports)
    .innerJoin(posOrders, and(eq(posOrders.tenantId, golfPassports.tenantId), eq(posOrders.id, golfPassports.orderId)))
    .innerJoin(
      golfRounds,
      and(eq(golfRounds.tenantId, golfPassports.tenantId), eq(golfRounds.orderId, golfPassports.orderId)),
    )
    .leftJoin(
      golfBagDrops,
      and(eq(golfBagDrops.tenantId, golfPassports.tenantId), eq(golfBagDrops.passportOrderId, golfPassports.orderId)),
    );

const inStore = (tenantId: Id<"Tenant">, storeId: Id<"Store">) =>
  and(eq(golfPassports.tenantId, tenantId), eq(posOrders.storeId, storeId));

export async function findPassport(tx: Tx, tenantId: Id<"Tenant">, storeId: Id<"Store">, orderId: string) {
  const [passport] = await passportsOf(tx).where(and(inStore(tenantId, storeId), eq(golfPassports.orderId, orderId)));
  return passport ?? null;
}

const roundUnderway = inArray(golfRounds.state, ["checked_in", "started"]);

const lockerKeyOut = sql`exists (
  select 1 from ${golfLockerKeys}
  where ${golfLockerKeys.tenantId} = ${posOrders.tenantId}
    and ${golfLockerKeys.orderId} = ${posOrders.id}
    and ${golfLockerKeys.status} = 'out'
)`;

const bagHeld = sql`exists (
  select 1 from ${golfBagDrops}
  where ${golfBagDrops.tenantId} = ${posOrders.tenantId}
    and ${golfBagDrops.passportOrderId} = ${posOrders.id}
    and ${golfBagDrops.releasedAt} is null
)`;

// -----
// A paid or void passport stays with the desk until its round ends, its locker
// key is in and its bag is released.
// -----
const stillHeld = or(roundUnderway, lockerKeyOut, bagHeld);
const closedHeld = and(ne(posOrders.status, "open"), stillHeld);

export function listActivePassports(tx: Tx, tenantId: Id<"Tenant">, storeId: Id<"Store">) {
  return passportsOf(tx)
    .where(and(inStore(tenantId, storeId), or(eq(posOrders.status, "open"), stillHeld)))
    .orderBy(asc(golfPassports.number));
}

// -----
// What keeps golf from being switched off, at any store of the tenant. It runs
// as elise_platform, so each query names the tenant.
// -----
export async function listUnfinishedGolfWork(tx: Tx, tenantId: Id<"Tenant">): Promise<string[]> {
  const passports = await tx
    .select({ number: golfPassports.number, order: posOrders.status, round: golfRounds.state })
    .from(golfPassports)
    .innerJoin(posOrders, and(eq(posOrders.tenantId, golfPassports.tenantId), eq(posOrders.id, golfPassports.orderId)))
    .innerJoin(
      golfRounds,
      and(eq(golfRounds.tenantId, golfPassports.tenantId), eq(golfRounds.orderId, golfPassports.orderId)),
    )
    .where(and(eq(golfPassports.tenantId, tenantId), or(eq(posOrders.status, "open"), roundUnderway)))
    .orderBy(asc(golfPassports.number));
  const keys = await tx
    .select({ keyNumber: golfLockerKeys.keyNumber })
    .from(golfLockerKeys)
    .where(and(eq(golfLockerKeys.tenantId, tenantId), eq(golfLockerKeys.status, "out")))
    .orderBy(asc(golfLockerKeys.keyNumber));
  const bags = await listUnreleasedBagTags(tx, tenantId);
  const open = passports.filter((passport) => passport.order === "open");
  const underway = passports.filter((passport) => passport.round === "checked_in" || passport.round === "started");
  return [
    ...open.map((passport) => `open passport ${passport.number}`),
    ...underway.map((passport) => `round of passport ${passport.number} has not ended`),
    ...keys.map((key) => `locker key ${key.keyNumber} is out`),
    ...bags.map((bag) => `bag ${bag.bagTag} is not released`),
  ];
}

export async function setRoundCaddie(tx: Tx, tenantId: Id<"Tenant">, orderId: string, caddieId: string) {
  await tx
    .update(golfRounds)
    .set({ caddieId })
    .where(and(eq(golfRounds.tenantId, tenantId), eq(golfRounds.orderId, orderId)));
}

export async function setRoundCart(tx: Tx, tenantId: Id<"Tenant">, orderId: string, cartNumber: string | null) {
  await tx
    .update(golfRounds)
    .set({ cartNumber })
    .where(and(eq(golfRounds.tenantId, tenantId), eq(golfRounds.orderId, orderId)));
}

// -----
// The closed orders of those passports, with their lines.
// -----
export async function listClosedPassportOrders(tx: Tx, tenantId: Id<"Tenant">, storeId: Id<"Store">) {
  const rows = await tx
    .select({ order: posOrders })
    .from(posOrders)
    .innerJoin(golfRounds, and(eq(golfRounds.tenantId, posOrders.tenantId), eq(golfRounds.orderId, posOrders.id)))
    .where(and(eq(posOrders.tenantId, tenantId), eq(posOrders.storeId, storeId), closedHeld))
    .orderBy(asc(posOrders.openedAt), asc(posOrders.id));
  const orders = rows.map((row) => row.order);
  return withLines(tx, tenantId, orders);
}

// -----
// Held until the transaction ends, so two moves of one round are checked one
// after the other. A line sold meanwhile can still join the round.
// -----
export async function lockRound(tx: Tx, tenantId: Id<"Tenant">, orderId: string): Promise<void> {
  await tx
    .select({ orderId: golfRounds.orderId })
    .from(golfRounds)
    .where(and(eq(golfRounds.tenantId, tenantId), eq(golfRounds.orderId, orderId)))
    .for("no key update");
}

export async function setRoundRating(
  tx: Tx,
  tenantId: Id<"Tenant">,
  orderId: string,
  rating: NonNullable<(typeof golfRounds.$inferSelect)["rating"]>,
): Promise<void> {
  await tx
    .update(golfRounds)
    .set({ rating })
    .where(and(eq(golfRounds.tenantId, tenantId), eq(golfRounds.orderId, orderId)));
}

export async function setRoundHoles(tx: Tx, tenantId: Id<"Tenant">, orderId: string, holes: number): Promise<void> {
  await tx
    .update(golfRounds)
    .set({ holes })
    .where(and(eq(golfRounds.tenantId, tenantId), eq(golfRounds.orderId, orderId)));
}

// -----
// The one place a round changes state: an ended round gives back a bag tag that
// came from no bag drop. A dropped bag's tag waits for its release (ADR 0047).
// -----
export async function setRoundState(
  tx: Tx,
  tenantId: Id<"Tenant">,
  orderId: string,
  state: (typeof golfRounds.$inferSelect)["state"],
  holesPlayed: number | null = null,
): Promise<void> {
  const round = and(eq(golfRounds.tenantId, tenantId), eq(golfRounds.orderId, orderId));
  await tx.update(golfRounds).set({ state, holesPlayed }).where(round);
  if (state === "checked_in" || state === "started") return;
  const [bag] = await tx
    .select({ id: golfBagDrops.id })
    .from(golfBagDrops)
    .where(
      and(
        eq(golfBagDrops.tenantId, tenantId),
        eq(golfBagDrops.passportOrderId, orderId),
        isNull(golfBagDrops.releasedAt),
      ),
    );
  if (bag === undefined) await releaseExternalId(tx, tenantId, orderId);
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
