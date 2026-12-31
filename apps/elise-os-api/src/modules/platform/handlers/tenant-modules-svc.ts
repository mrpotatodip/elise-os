import { Effect } from "effect";
import { listTenantModules } from "@repo/db";

import type { TenantModuleList } from "@repo/contracts";

import type { AppDeps } from "#/lib/app-deps";
import { type DbError, dbQuery, NotFound } from "#/lib/effect-runner";

export const listTenantModulesSvc = (deps: AppDeps): Effect.Effect<TenantModuleList, DbError | NotFound> =>
  Effect.gen(function* () {
    const { platformDb } = deps;
    if (platformDb === null) return yield* new NotFound();
    return yield* dbQuery(() => platformDb((db) => listTenantModules(db)));
  });
