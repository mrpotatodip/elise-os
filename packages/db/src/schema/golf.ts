import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { posOrders } from "./pos.ts";
import { tenants, tenantStores, tenantTerminals } from "./tenant.ts";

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
