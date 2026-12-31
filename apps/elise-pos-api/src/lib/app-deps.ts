import { parseInstant } from "@repo/core";
import { onConnection } from "@repo/db";

import type { Id, Instant } from "@repo/core";
import type { Db } from "@repo/db";

import type { ApiModule } from "#/lib/api-module";
import { newId } from "#/lib/new-id";

export type Bindings = {
  HYPERDRIVE: Hyperdrive;
  HYPERDRIVE_AUTH: Hyperdrive;
  AUTH_SECRET: string;
  API_URL: string;
  WEB_URL: string;
};

export type OnDb = <Result>(run: (db: Db) => Promise<Result>) => Promise<Result>;

export type AppDeps = {
  readonly tenantDb: OnDb;
  readonly authDb: OnDb;
  readonly authSecret: string;
  readonly apiUrl: string;
  readonly webUrl: string;
  readonly now: () => Instant;
  readonly newId: <Entity extends string>() => Id<Entity>;
  readonly modules: readonly ApiModule[];
};

// -----
// What the environment gives. The app adds the modules it was built with.
// -----
export type EnvDeps = Omit<AppDeps, "modules">;

// -----
// Two connections, two database users: HYPERDRIVE signs in as elise_app, and
// HYPERDRIVE_AUTH as a member of elise_auth. Both Hyperdrive configs keep
// query caching off (tenancy 2.5).
// -----
export const depsFromEnv = (env: Bindings): EnvDeps => ({
  tenantDb: (run) => onConnection(env.HYPERDRIVE.connectionString, run),
  authDb: (run) => onConnection(env.HYPERDRIVE_AUTH.connectionString, run),
  get authSecret() {
    return env.AUTH_SECRET;
  },
  get apiUrl() {
    return env.API_URL;
  },
  get webUrl() {
    return env.WEB_URL;
  },
  now: () => parseInstant(Date.now()),
  newId,
});
