import { createMiddleware } from "hono/factory";

import type { CorePermission } from "@repo/core";
import type { ModulePermission } from "@repo/modules";

import { ForbiddenError } from "#/lib/errors";
import type { AppEnv } from "#/types/app-env";

export const requirePermission = (permission: CorePermission | ModulePermission) =>
  createMiddleware<AppEnv>(async (c, next) => {
    if (!c.get("staff").permissions.includes(permission)) {
      throw new ForbiddenError("Your permission role does not allow this");
    }
    await next();
  });
