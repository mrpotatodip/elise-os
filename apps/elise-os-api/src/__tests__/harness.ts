import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { PGlite } from "@electric-sql/pglite";
import { idAt, parseInstant, parseLocalTime, parseTimeZone } from "@repo/core";
import { createTenant, schema, type ModuleName } from "@repo/db";
import { hashPassword } from "better-auth/crypto";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { z } from "zod";

import { buildApp } from "#/app";
import type { ApiModule } from "#/lib/api-module";
import type { EnvDeps } from "#/lib/app-deps";

export const NOW = parseInstant(Date.UTC(2027, 0, 15, 2));
export const PASSWORD = "correct horse battery";

const migrationsFolder = join(dirname(fileURLToPath(import.meta.url)), "../../../../packages/db/migrations");

export async function openTestApp(
  addRoutes: (app: ReturnType<typeof buildApp>) => void = () => undefined,
  apiModules?: readonly ApiModule[],
  overrides: Partial<EnvDeps> = {},
) {
  const client = new PGlite();
  const db = drizzle(client, { schema, casing: "snake_case" });
  await migrate(db, { migrationsFolder });
  await client.exec("set role elise_app");

  let serial = 0;
  const newId: EnvDeps["newId"] = () => {
    serial += 1;
    const bytes = new Uint8Array(10);
    new DataView(bytes.buffer).setUint32(6, serial);
    return idAt(NOW, bytes);
  };
  const passwordHash = await hashPassword(PASSWORD);
  const deps: EnvDeps = {
    tenantDb: (run) => run(db),
    authDb: (run) => run(db),
    platformDb: (run) => run(db),
    authSecret: "t".repeat(32),
    apiUrl: "http://localhost",
    webUrl: "http://web.localhost",
    now: () => NOW,
    newId,
    ...overrides,
  };
  const app = buildApp(() => deps, apiModules);
  addRoutes(app);

  const asOwner = async <Result>(run: () => Promise<Result>) => {
    await client.exec("reset role");
    const result = await run();
    await client.exec("set role elise_app");
    return result;
  };

  const addTenant = async (name: string, email: string, modules: ModuleName[] = ["pos"]) => {
    const tenantId = newId<"Tenant">();
    const storeId = newId<"Store">();
    const managerId = newId<"Staff">();
    const roleId = newId<"Role">();
    const { loginId } = await createTenant(db, {
      tenantId,
      name,
      currency: "PHP",
      store: {
        id: storeId,
        name: `${name} main`,
        timezone: parseTimeZone("Asia/Manila"),
        dayCutoff: parseLocalTime(240),
      },
      modules,
      pos: {
        standardPriceListId: newId<"PriceList">(),
        counterChannelId: newId<"Channel">(),
        cashTenderTypeId: newId<"TenderType">(),
      },
      manager: {
        partyId: managerId,
        name: "Manager",
        roleId,
        login: { id: newId<"Login">(), accountId: newId<"Account">(), email, passwordHash },
      },
    });
    return { tenantId, storeId, managerId, roleId, loginId, name };
  };

  const signIn = async (email: string) => {
    const res = await app.request("/auth/sign-in/email", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password: PASSWORD }),
    });
    const cookie = res.headers.get("set-cookie")?.split(";")[0] ?? "";
    const call = async (
      method: string,
      path: string,
      body?: Record<string, z.core.util.JSONType>,
      headers: Record<string, string> = {},
    ) => {
      const response = await app.request(path, {
        method,
        headers: { cookie, origin: "http://localhost", "content-type": "application/json", ...headers },
        body: body === undefined ? null : JSON.stringify(body),
      });
      return { status: response.status, body: await response.json() };
    };
    return { status: res.status, call };
  };

  const query = (statement: ReturnType<typeof sql>) => asOwner(async () => (await db.execute(statement)).rows);

  return { app, db, deps, addTenant, signIn, asOwner, query, close: () => client.close() };
}

export type TestApp = Awaited<ReturnType<typeof openTestApp>>;
