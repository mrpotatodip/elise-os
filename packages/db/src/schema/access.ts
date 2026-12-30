import { pgTable, primaryKey, text, unique, uuid } from "drizzle-orm/pg-core";

import { tenants } from "./tenant.ts";

export const accessRoles = pgTable(
  "access_roles",
  {
    tenantId: uuid()
      .notNull()
      .references(() => tenants.id),
    id: uuid().notNull(),
    name: text().notNull(),
    permissions: text().array().notNull(),
  },
  (table) => [primaryKey({ columns: [table.tenantId, table.id] }), unique().on(table.tenantId, table.name)],
);
