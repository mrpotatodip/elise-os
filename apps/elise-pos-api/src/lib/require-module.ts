import { createMiddleware } from "hono/factory";
import { isModuleOn } from "@repo/db";

import type { ModuleName } from "@repo/db";

import { dbQuery, runEffect } from "#/lib/effect-runner";
import { ForbiddenError } from "#/lib/errors";
import type { AppEnv } from "#/types/app-env";

export const requireModule = (module: ModuleName) =>
  createMiddleware<AppEnv>(async (c, next) => {
    const on = await runEffect(dbQuery(() => isModuleOn(c.get("tx"), c.get("staff").tenantId, module)));
    if (!on) throw new ForbiddenError("This module is off for the tenant", "MODULE_OFF");
    await next();
  });
