import { pgTable, primaryKey, text, unique, uuid } from "drizzle-orm/pg-core";

import { tenants } from "./tenant.ts";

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
