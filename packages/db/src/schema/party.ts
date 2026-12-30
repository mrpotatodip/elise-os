import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

import { accessRoles } from "./access.ts";
import { platformLogins } from "./platform.ts";
import { tenants } from "./tenant.ts";

export const parties = pgTable(
  "parties",
  {
    tenantId: uuid()
      .notNull()
      .references(() => tenants.id),
    id: uuid().notNull(),
    kind: text({ enum: ["person", "organisation"] }).notNull(),
    displayName: text().notNull(),
    archived: boolean().notNull().default(false),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    check("parties_kind", sql`${table.kind} in ('person', 'organisation')`),
  ],
);

export const partyPersons = pgTable(
  "party_persons",
  {
    tenantId: uuid().notNull(),
    partyId: uuid().notNull(),
    loginId: uuid().references(() => platformLogins.id),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.partyId] }),
    unique().on(table.tenantId, table.loginId),
    index().on(table.loginId),
    foreignKey({ columns: [table.tenantId, table.partyId], foreignColumns: [parties.tenantId, parties.id] }),
  ],
);

export const partyStaff = pgTable(
  "party_staff",
  {
    tenantId: uuid().notNull(),
    partyId: uuid().notNull(),
    roleId: uuid().notNull(),
    storeIds: uuid().array(),
    status: text({ enum: ["active", "ended"] })
      .notNull()
      .default("active"),
    endedAt: timestamp({ withTimezone: true }),
    pinVerifier: text(),
    offlinePinVerifier: text(),
    deadPinVerifier: text(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.partyId] }),
    index().on(table.tenantId, table.roleId),
    foreignKey({
      columns: [table.tenantId, table.partyId],
      foreignColumns: [partyPersons.tenantId, partyPersons.partyId],
    }),
    foreignKey({ columns: [table.tenantId, table.roleId], foreignColumns: [accessRoles.tenantId, accessRoles.id] }),
    check(
      "party_staff_status",
      sql`${table.status} in ('active', 'ended') and (${table.status} = 'active') = (${table.endedAt} is null)`,
    ),
    check("party_staff_stores", sql`${table.storeIds} is null or cardinality(${table.storeIds}) > 0`),
  ],
);

export const partyInvites = pgTable(
  "party_invites",
  {
    tenantId: uuid().notNull(),
    id: uuid().notNull(),
    partyId: uuid().notNull(),
    email: text(),
    phone: text(),
    tokenHash: text().notNull().unique(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    acceptedAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    index().on(table.tenantId, table.partyId),
    foreignKey({
      columns: [table.tenantId, table.partyId],
      foreignColumns: [partyStaff.tenantId, partyStaff.partyId],
    }),
    check("party_invites_to", sql`(${table.email} is null) <> (${table.phone} is null)`),
  ],
);

export const partyCustomerGroups = pgTable(
  "party_customer_groups",
  {
    tenantId: uuid()
      .notNull()
      .references(() => tenants.id),
    id: uuid().notNull(),
    key: text().notNull(),
    name: text().notNull(),
  },
  (table) => [primaryKey({ columns: [table.tenantId, table.id] }), unique().on(table.tenantId, table.key)],
);
