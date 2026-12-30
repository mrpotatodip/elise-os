import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { schema, withAuth } from "@repo/db";

import type { Db } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";

const authOn = (db: Db, deps: AppDeps) =>
  betterAuth({
    basePath: "/auth",
    baseURL: deps.apiUrl,
    secret: deps.authSecret,
    trustedOrigins: [deps.webUrl],
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: { user: schema.platformLogins, session: schema.platformSessions, account: schema.platformAccounts },
    }),
    emailAndPassword: { enabled: true, disableSignUp: true },
    // -----
    // better-auth's limiter counts in one isolate's memory, and with no client
    // IP puts every caller in one bucket. countSignInTry is the limit (ADR 0026).
    // -----
    rateLimit: { enabled: false },
    session: { additionalFields: { activeTenantId: { type: "string", required: false, input: false } } },
    // -----
    // better-auth skips the origin check under a test runner unless it is set.
    // -----
    advanced: { disableOriginCheck: false, database: { generateId: () => deps.newId() } },
  });

export const onAuth = <Result>(deps: AppDeps, run: (auth: ReturnType<typeof authOn>) => Promise<Result>) =>
  deps.authDb((db) => withAuth(db, null, (tx) => run(authOn(tx, deps))));
