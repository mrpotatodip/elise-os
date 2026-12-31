import { bigint, jsonb, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { tenants } from "./tenant.ts";

export const auditLog = pgTable(
  "audit_log",
  {
    tenantId: uuid()
      .notNull()
      .references(() => tenants.id),
    id: bigint({ mode: "number" }).generatedByDefaultAsIdentity(),
    tableName: text().notNull(),
    action: text({ enum: ["insert", "update", "delete"] }).notNull(),
    staffId: uuid(),
    terminalId: uuid(),
    superuserLoginId: uuid(),
    at: timestamp({ withTimezone: true }).notNull().defaultNow(),
    before: jsonb(),
    after: jsonb(),
  },
  (table) => [primaryKey({ columns: [table.tenantId, table.id] })],
);
