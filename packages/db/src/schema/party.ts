import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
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
    givenName: text(),
    familyName: text(),
    birthDate: date({ mode: "string" }),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.partyId] }),
    unique().on(table.tenantId, table.loginId),
    index().on(table.loginId),
    foreignKey({ columns: [table.tenantId, table.partyId], foreignColumns: [parties.tenantId, parties.id] }),
  ],
);

export const partyOrganisations = pgTable(
  "party_organisations",
  {
    tenantId: uuid().notNull(),
    partyId: uuid().notNull(),
    legalName: text(),
    tradeName: text(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.partyId] }),
    foreignKey({ columns: [table.tenantId, table.partyId], foreignColumns: [parties.tenantId, parties.id] }),
  ],
);

export const partyContacts = pgTable(
  "party_contacts",
  {
    tenantId: uuid().notNull(),
    id: uuid().notNull(),
    partyId: uuid().notNull(),
    kind: text({ enum: ["phone", "email"] }).notNull(),
    value: text().notNull(),
    matchKey: text().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    index().on(table.tenantId, table.partyId),
    index().on(table.tenantId, table.kind, table.matchKey),
    foreignKey({ columns: [table.tenantId, table.partyId], foreignColumns: [parties.tenantId, parties.id] }),
    check("party_contacts_kind", sql`${table.kind} in ('phone', 'email')`),
  ],
);

export const partyAddresses = pgTable(
  "party_addresses",
  {
    tenantId: uuid().notNull(),
    id: uuid().notNull(),
    partyId: uuid().notNull(),
    line1: text().notNull(),
    line2: text(),
    city: text(),
    province: text(),
    postalCode: text(),
    country: text(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    index().on(table.tenantId, table.partyId),
    foreignKey({ columns: [table.tenantId, table.partyId], foreignColumns: [parties.tenantId, parties.id] }),
  ],
);

export const partyTaxIds = pgTable(
  "party_tax_ids",
  {
    tenantId: uuid().notNull(),
    id: uuid().notNull(),
    partyId: uuid().notNull(),
    kind: text({ enum: ["tin", "senior", "pwd"] }).notNull(),
    number: text().notNull(),
    matchKey: text().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    index().on(table.tenantId, table.partyId),
    index().on(table.tenantId, table.kind, table.matchKey),
    foreignKey({ columns: [table.tenantId, table.partyId], foreignColumns: [parties.tenantId, parties.id] }),
    check("party_tax_ids_kind", sql`${table.kind} in ('tin', 'senior', 'pwd')`),
  ],
);

export const partyRelationships = pgTable(
  "party_relationships",
  {
    tenantId: uuid().notNull(),
    id: uuid().notNull(),
    fromPartyId: uuid().notNull(),
    toPartyId: uuid().notNull(),
    kind: text({ enum: ["contact_for", "works_for"] }).notNull(),
    startsOn: date({ mode: "string" }).notNull(),
    endsOn: date({ mode: "string" }),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    index().on(table.tenantId, table.fromPartyId),
    index().on(table.tenantId, table.toPartyId),
    foreignKey({ columns: [table.tenantId, table.fromPartyId], foreignColumns: [parties.tenantId, parties.id] }),
    foreignKey({ columns: [table.tenantId, table.toPartyId], foreignColumns: [parties.tenantId, parties.id] }),
    check("party_relationships_kind", sql`${table.kind} in ('contact_for', 'works_for')`),
    check("party_relationships_two", sql`${table.fromPartyId} <> ${table.toPartyId}`),
    check("party_relationships_dates", sql`${table.endsOn} is null or ${table.endsOn} >= ${table.startsOn}`),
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
    pinFailures: integer().notNull().default(0),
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
    isDefault: boolean().notNull().default(false),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    unique().on(table.tenantId, table.key),
    uniqueIndex("party_customer_groups_one_default")
      .on(table.tenantId)
      .where(sql`${table.isDefault}`),
  ],
);

export const partyCustomers = pgTable(
  "party_customers",
  {
    tenantId: uuid().notNull(),
    partyId: uuid().notNull(),
    customerGroupId: uuid(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.partyId] }),
    foreignKey({ columns: [table.tenantId, table.partyId], foreignColumns: [parties.tenantId, parties.id] }),
    foreignKey({
      columns: [table.tenantId, table.customerGroupId],
      foreignColumns: [partyCustomerGroups.tenantId, partyCustomerGroups.id],
    }),
  ],
);
