import { createMiddleware } from "hono/factory";
import { isModuleOn } from "@repo/db";

import type { Id } from "@repo/core";
import type { ModuleName } from "@repo/db";
import type { Context } from "hono";

import { dbQuery, runEffect } from "#/lib/effect-runner";
import { ForbiddenError } from "#/lib/errors";
import type { AppEnv } from "#/types/app-env";

const moduleGate = (module: ModuleName, tenantOf: (c: Context<AppEnv>) => Id<"Tenant">) =>
  createMiddleware<AppEnv>(async (c, next) => {
    const on = await runEffect(dbQuery(() => isModuleOn(c.get("tx"), tenantOf(c), module)));
    if (!on) throw new ForbiddenError("This module is off for the tenant", "MODULE_OFF");
    await next();
  });

export const requireModule = (module: ModuleName) => moduleGate(module, (c) => c.get("staff").tenantId);

// -----
// For a terminal route that needs no signed-in staff member.
// -----
export const requireTerminalModule = (module: ModuleName) => moduleGate(module, (c) => c.get("terminal").tenantId);
