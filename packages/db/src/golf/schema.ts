import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { CHARGE_TYPES, ROUND_FEE_TYPES } from "@repo/golf";

import { parties, partyStaff } from "../schema/party.ts";
import { posOrderLines, posOrders, posSkus } from "../schema/pos.ts";
import { tenants, tenantStores, tenantTerminals } from "../schema/tenant.ts";

const tenantId = () =>
  uuid()
    .notNull()
    .references(() => tenants.id);

// -----
// The golf record of an order of the passport type. Its player is the order's
// customer and its store is the order's store (ADR 0025).
// -----
export const golfPassports = pgTable(
  "golf_passports",
  {
    tenantId: tenantId(),
    orderId: uuid().notNull(),
    number: text().notNull(),
    paperSerial: text().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.orderId] }),
    foreignKey({ columns: [table.tenantId, table.orderId], foreignColumns: [posOrders.tenantId, posOrders.id] }),
    unique("golf_passports_number").on(table.tenantId, table.number),
    uniqueIndex("golf_passports_paper_serial").on(table.tenantId, sql`lower(${table.paperSerial})`),
  ],
);

// -----
// An outlet is a set of one store's terminals, such as a tee house (ADR 0034).
// -----
export const golfOutlets = pgTable(
  "golf_outlets",
  {
    tenantId: tenantId(),
    id: uuid().notNull(),
    storeId: uuid().notNull(),
    name: text().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    foreignKey({ columns: [table.tenantId, table.storeId], foreignColumns: [tenantStores.tenantId, tenantStores.id] }),
    uniqueIndex("golf_outlets_name").on(table.tenantId, table.storeId, sql`lower(${table.name})`),
  ],
);

// -----
// Keyed by the terminal, so it is in at most one outlet. A row is never deleted:
// a terminal taken out of its outlet has none.
// -----
export const golfOutletTerminals = pgTable(
  "golf_outlet_terminals",
  {
    tenantId: tenantId(),
    terminalId: uuid().notNull(),
    outletId: uuid(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.terminalId] }),
    foreignKey({
      columns: [table.tenantId, table.terminalId],
      foreignColumns: [tenantTerminals.tenantId, tenantTerminals.id],
    }),
    foreignKey({ columns: [table.tenantId, table.outletId], foreignColumns: [golfOutlets.tenantId, golfOutlets.id] }),
    index().on(table.tenantId, table.outletId),
  ],
);

// -----
// The golf party role of a caddie (ADR 0007). A number is unique among the
// active caddies, so an ended caddie's number can be given again (ADR 0032).
// -----
export const golfCaddies = pgTable(
  "golf_caddies",
  {
    tenantId: tenantId(),
    partyId: uuid().notNull(),
    number: text().notNull(),
    status: text({ enum: ["active", "ended"] })
      .notNull()
      .default("active"),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.partyId] }),
    foreignKey({ columns: [table.tenantId, table.partyId], foreignColumns: [parties.tenantId, parties.id] }),
    uniqueIndex("golf_caddies_active_number")
      .on(table.tenantId, sql`lower(${table.number})`)
      .where(sql`${table.status} = 'active'`),
    check("golf_caddies_status", sql`${table.status} in ('active', 'ended')`),
  ],
);

// -----
// A person's golf membership (ADR 0045). A number is never used again, and a
// person holds one active membership at most.
// -----
export const golfMemberships = pgTable(
  "golf_memberships",
  {
    tenantId: tenantId(),
    id: uuid().notNull(),
    partyId: uuid().notNull(),
    number: text().notNull(),
    status: text({ enum: ["active", "ended"] })
      .notNull()
      .default("active"),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    foreignKey({ columns: [table.tenantId, table.partyId], foreignColumns: [parties.tenantId, parties.id] }),
    uniqueIndex("golf_memberships_number").on(table.tenantId, sql`lower(${table.number})`),
    uniqueIndex("golf_memberships_active_holder")
      .on(table.tenantId, table.partyId)
      .where(sql`${table.status} = 'active'`),
    check("golf_memberships_status", sql`${table.status} in ('active', 'ended')`),
  ],
);

// -----
// A player's bag, taken in at the caddie house before a passport exists
// (ADR 0046). Its tag is taken until the bag is released.
// -----
export const golfBagDrops = pgTable(
  "golf_bag_drops",
  {
    tenantId: tenantId(),
    id: uuid().notNull(),
    storeId: uuid().notNull(),
    bagTag: text().notNull(),
    clubs: integer().notNull(),
    takenBy: uuid().notNull(),
    takenAt: timestamp({ withTimezone: true }).notNull(),
    releasedAt: timestamp({ withTimezone: true }),
    releasedBy: uuid(),
    releasedClubs: integer(),
    // -----
    // The passport that took the bag. A passport takes one at most.
    // -----
    passportOrderId: uuid(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    foreignKey({ columns: [table.tenantId, table.storeId], foreignColumns: [tenantStores.tenantId, tenantStores.id] }),
    foreignKey({
      columns: [table.tenantId, table.passportOrderId],
      foreignColumns: [golfPassports.tenantId, golfPassports.orderId],
    }),
    unique("golf_bag_drops_passport").on(table.tenantId, table.passportOrderId),
    foreignKey({
      columns: [table.tenantId, table.takenBy],
      foreignColumns: [partyStaff.tenantId, partyStaff.partyId],
    }),
    uniqueIndex("golf_bag_drops_tag")
      .on(table.tenantId, sql`lower(${table.bagTag})`)
      .where(sql`${table.releasedAt} is null`),
    foreignKey({
      columns: [table.tenantId, table.releasedBy],
      foreignColumns: [partyStaff.tenantId, partyStaff.partyId],
    }),
    check("golf_bag_drops_clubs", sql`${table.clubs} between 1 and 99`),
    check("golf_bag_drops_released_clubs", sql`${table.releasedClubs} between 1 and 99`),
    check(
      "golf_bag_drops_release",
      sql`(${table.releasedAt} is null) = (${table.releasedBy} is null) and (${table.releasedAt} is null) = (${table.releasedClubs} is null)`,
    ),
  ],
);

// -----
// A passport has at most one round, so the round is keyed by it. A tee time is
// minutes after midnight.
// -----
export const golfRounds = pgTable(
  "golf_rounds",
  {
    tenantId: tenantId(),
    orderId: uuid().notNull(),
    state: text({ enum: ["checked_in", "started", "finished", "partial", "cancelled"] })
      .notNull()
      .default("checked_in"),
    holes: integer(),
    cartNumber: text(),
    teeTime: integer(),
    caddieId: uuid(),
    holesPlayed: integer(),
    rating: text({ enum: ["poor", "fair", "good", "excellent"] }),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.orderId] }),
    foreignKey({
      columns: [table.tenantId, table.orderId],
      foreignColumns: [golfPassports.tenantId, golfPassports.orderId],
    }),
    foreignKey({
      columns: [table.tenantId, table.caddieId],
      foreignColumns: [golfCaddies.tenantId, golfCaddies.partyId],
    }),
    check("golf_rounds_state", sql`${table.state} in ('checked_in', 'started', 'finished', 'partial', 'cancelled')`),
    check("golf_rounds_holes", sql`${table.holes} in (9, 18, 27, 36)`),
    check("golf_rounds_tee_time", sql`${table.teeTime} between 0 and 1439`),
    check("golf_rounds_holes_played", sql`${table.holesPlayed} between 1 and 35`),
    check("golf_rounds_rating", sql`${table.rating} in ('poor', 'fair', 'good', 'excellent')`),
  ],
);

// -----
// One locker key handed to one passport. A passport has at most one key out.
// -----
export const golfLockerKeys = pgTable(
  "golf_locker_keys",
  {
    tenantId: tenantId(),
    id: uuid().notNull(),
    orderId: uuid().notNull(),
    keyNumber: text().notNull(),
    status: text({ enum: ["out", "returned", "lost"] })
      .notNull()
      .default("out"),
    issuedBy: uuid().notNull(),
    issuedAt: timestamp({ withTimezone: true }).notNull(),
    closedBy: uuid(),
    closedAt: timestamp({ withTimezone: true }),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    foreignKey({
      columns: [table.tenantId, table.orderId],
      foreignColumns: [golfPassports.tenantId, golfPassports.orderId],
    }),
    foreignKey({
      columns: [table.tenantId, table.issuedBy],
      foreignColumns: [partyStaff.tenantId, partyStaff.partyId],
    }),
    foreignKey({
      columns: [table.tenantId, table.closedBy],
      foreignColumns: [partyStaff.tenantId, partyStaff.partyId],
    }),
    index("golf_locker_keys_order").on(table.tenantId, table.orderId),
    uniqueIndex("golf_locker_keys_out")
      .on(table.tenantId, table.orderId)
      .where(sql`${table.status} = 'out'`),
    check("golf_locker_keys_status", sql`${table.status} in ('out', 'returned', 'lost')`),
  ],
);

// -----
// Which golf charge a SKU is. A cleared one is null: no row is deleted.
// -----
export const golfSkuChargeTypes = pgTable(
  "golf_sku_charge_types",
  {
    tenantId: tenantId(),
    skuId: uuid().notNull(),
    chargeType: text({ enum: CHARGE_TYPES }),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.skuId] }),
    foreignKey({ columns: [table.tenantId, table.skuId], foreignColumns: [posSkus.tenantId, posSkus.id] }),
    uniqueIndex("golf_sku_charge_types_lost_key")
      .on(table.tenantId)
      .where(sql`${table.chargeType} = 'lost_key'`),
    check(
      "golf_sku_charge_types_type",
      sql`${table.chargeType} in ('green', 'cart', 'users', 'caddie', 'insurance', 'environmental', 'lost_key')`,
    ),
  ],
);

// -----
// An order line that sells a fee of a round, with the fee it was sold as. It is
// keyed by the line, so it stays on the round wherever the line moves
// (ADR 0037).
// -----
export const golfRoundLines = pgTable(
  "golf_round_lines",
  {
    tenantId: tenantId(),
    lineId: uuid().notNull(),
    orderId: uuid().notNull(),
    chargeType: text({ enum: ROUND_FEE_TYPES }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.lineId] }),
    foreignKey({
      columns: [table.tenantId, table.lineId],
      foreignColumns: [posOrderLines.tenantId, posOrderLines.id],
    }),
    foreignKey({
      columns: [table.tenantId, table.orderId],
      foreignColumns: [golfRounds.tenantId, golfRounds.orderId],
    }),
    index("golf_round_lines_round").on(table.tenantId, table.orderId),
    check(
      "golf_round_lines_type",
      sql`${table.chargeType} in ('green', 'cart', 'users', 'caddie', 'insurance', 'environmental')`,
    ),
  ],
);
