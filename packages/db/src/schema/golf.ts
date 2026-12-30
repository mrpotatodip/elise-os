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

import { partyStaff } from "./party.ts";
import { posOrders, posSkus } from "./pos.ts";
import { tenants } from "./tenant.ts";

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
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.orderId] }),
    foreignKey({
      columns: [table.tenantId, table.orderId],
      foreignColumns: [golfPassports.tenantId, golfPassports.orderId],
    }),
    check("golf_rounds_state", sql`${table.state} in ('checked_in', 'started', 'finished', 'partial', 'cancelled')`),
    check("golf_rounds_holes", sql`${table.holes} in (9, 18, 27, 36)`),
    check("golf_rounds_tee_time", sql`${table.teeTime} between 0 and 1439`),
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
    chargeType: text({ enum: ["lost_key"] }),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.skuId] }),
    foreignKey({ columns: [table.tenantId, table.skuId], foreignColumns: [posSkus.tenantId, posSkus.id] }),
    uniqueIndex("golf_sku_charge_types_lost_key")
      .on(table.tenantId)
      .where(sql`${table.chargeType} = 'lost_key'`),
    check("golf_sku_charge_types_type", sql`${table.chargeType} in ('lost_key')`),
  ],
);
