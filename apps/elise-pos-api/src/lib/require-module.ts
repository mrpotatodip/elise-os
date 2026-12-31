import { createMiddleware } from "hono/factory";
import { Effect } from "effect";
import { listOnModules } from "@repo/db";

import type { Id } from "@repo/core";
import type { Tx } from "@repo/db";
import type { Context } from "hono";

import type { ApiModule } from "#/lib/api-module";
import { type DbError, dbQuery, runEffect } from "#/lib/effect-runner";
import { ForbiddenError } from "#/lib/errors";
import type { AppEnv } from "#/types/app-env";

export const MODULE_OFF_MESSAGE = "This module is off for the tenant";

// -----
// A name is a plain string here: the app may be built with a module of its own
// (ADR 0036).
// -----
export const onModules = (tx: Tx, tenantId: Id<"Tenant">): Effect.Effect<readonly string[], DbError> =>
  dbQuery(() => listOnModules(tx, tenantId));

// -----
// The entries of the app's modules that the tenant has on, in list order.
// -----
export const modulesOn = (
  modules: readonly ApiModule[],
  tx: Tx,
  tenantId: Id<"Tenant">,
): Effect.Effect<ApiModule[], DbError> =>
  Effect.map(onModules(tx, tenantId), (on) => modules.filter((module) => on.includes(module.manifest.name)));

const moduleGate = (module: string, tenantOf: (c: Context<AppEnv>) => Id<"Tenant">) =>
  createMiddleware<AppEnv>(async (c, next) => {
    const on = await runEffect(onModules(c.get("tx"), tenantOf(c)));
    if (!on.includes(module)) throw new ForbiddenError(MODULE_OFF_MESSAGE, "MODULE_OFF");
    await next();
  });

export const requireModule = (module: string) => moduleGate(module, (c) => c.get("staff").tenantId);

// -----
// For a terminal route that needs no signed-in staff member.
// -----
export const requireTerminalModule = (module: string) => moduleGate(module, (c) => c.get("terminal").tenantId);
