import { MODULE_NAMES } from "@repo/modules";
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  foreignKey,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

export const tenants = pgTable("tenants", {
  id: uuid().primaryKey(),
  name: text().notNull(),
  currency: text().notNull(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

type Json = string | number | boolean | null | readonly Json[] | { readonly [key: string]: Json };
export type CommandAnswer = Readonly<Record<string, Json>>;

export const tenantCommands = pgTable(
  "tenant_commands",
  {
    tenantId: uuid()
      .notNull()
      .references(() => tenants.id),
    commandId: uuid().notNull(),
    answer: jsonb().$type<CommandAnswer>().notNull(),
    at: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.tenantId, table.commandId] })],
);

export const tenantModules = pgTable(
  "tenant_modules",
  {
    tenantId: uuid()
      .notNull()
      .references(() => tenants.id),
    module: text({ enum: MODULE_NAMES }).notNull(),
    enabled: boolean().notNull().default(true),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.module] }),
    check("tenant_modules_module", sql`${table.module} in (${sql.raw(MODULE_NAMES.map((n) => `'${n}'`).join(", "))})`),
  ],
);

export const tenantStores = pgTable(
  "tenant_stores",
  {
    tenantId: uuid()
      .notNull()
      .references(() => tenants.id),
    id: uuid().notNull(),
    name: text().notNull(),
    timezone: text().notNull(),
    dayCutoffMinutes: integer().notNull().default(0),
    archived: boolean().notNull().default(false),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    check("tenant_stores_day_cutoff", sql`${table.dayCutoffMinutes} between 0 and 1439`),
  ],
);

export const tenantTerminals = pgTable(
  "tenant_terminals",
  {
    tenantId: uuid().notNull(),
    id: uuid().notNull(),
    storeId: uuid().notNull(),
    code: text().notNull(),
    pairingCodeHash: text().unique(),
    pairingExpiresAt: timestamp({ withTimezone: true }),
    credentialHash: text().unique(),
    revokedAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    // -----
    // The price data version of the copy this terminal last downloaded.
    // -----
    syncedPriceVersion: bigint({ mode: "number" }),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    unique().on(table.tenantId, table.code),
    foreignKey({ columns: [table.tenantId, table.storeId], foreignColumns: [tenantStores.tenantId, tenantStores.id] }),
    check("tenant_terminals_code", sql`${table.code} ~ '^[A-Z0-9]{1,8}$'`),
    check("tenant_terminals_pairing", sql`(${table.pairingCodeHash} is null) = (${table.pairingExpiresAt} is null)`),
  ],
);

export const tenantStoreHolidays = pgTable(
  "tenant_store_holidays",
  {
    tenantId: uuid().notNull(),
    storeId: uuid().notNull(),
    date: date({ mode: "string" }).notNull(),
    name: text().notNull(),
    archived: boolean().notNull().default(false),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.storeId, table.date] }),
    foreignKey({ columns: [table.tenantId, table.storeId], foreignColumns: [tenantStores.tenantId, tenantStores.id] }),
  ],
);
