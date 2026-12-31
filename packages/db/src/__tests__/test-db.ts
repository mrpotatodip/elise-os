import { fileURLToPath } from "node:url";

import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

import * as schema from "../schema/index.ts";

const migrationsFolder = fileURLToPath(new URL("../../migrations", import.meta.url));

export async function openTestDb() {
  const client = new PGlite();
  const db = drizzle(client, { schema, casing: "snake_case" });
  await migrate(db, { migrationsFolder });
  return {
    db,
    asApp: () => client.exec("set role elise_app"),
    asOwner: () => client.exec("reset role"),
    allowAnyModule: () => client.exec("alter table tenant_modules drop constraint if exists tenant_modules_module"),
    close: () => client.close(),
  };
}

export type TestDb = Awaited<ReturnType<typeof openTestDb>>;
