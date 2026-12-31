import { parseInstant } from "@repo/core";
import { onConnection } from "@repo/db";

import type { Id, Instant } from "@repo/core";
import type { Db } from "@repo/db";

import type { ApiModule } from "#/lib/api-module";
import { newId } from "#/lib/new-id";

export type Bindings = {
  HYPERDRIVE: Hyperdrive;
  HYPERDRIVE_AUTH: Hyperdrive;
  HYPERDRIVE_PLATFORM?: Hyperdrive;
  AUTH_SECRET: string;
  API_URL: string;
  WEB_URL: string;
};

export type OnDb = <Result>(run: (db: Db) => Promise<Result>) => Promise<Result>;

export type AppDeps = {
  readonly tenantDb: OnDb;
  readonly authDb: OnDb;
  readonly platformDb: OnDb | null;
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

const platformDbOf = (platform: Hyperdrive | undefined): OnDb | null =>
  platform === undefined ? null : (run) => onConnection(platform.connectionString, run);

// -----
// One connection for each database user: HYPERDRIVE signs in as elise_app,
// HYPERDRIVE_AUTH as a member of elise_auth, and the optional
// HYPERDRIVE_PLATFORM as a member of elise_platform. Every Hyperdrive config
// keeps query caching off (tenancy 2.5).
// -----
export const depsFromEnv = (env: Bindings): EnvDeps => ({
  tenantDb: (run) => onConnection(env.HYPERDRIVE.connectionString, run),
  authDb: (run) => onConnection(env.HYPERDRIVE_AUTH.connectionString, run),
  get platformDb() {
    return platformDbOf(env.HYPERDRIVE_PLATFORM);
  },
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
