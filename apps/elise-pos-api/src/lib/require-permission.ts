import { createMiddleware } from "hono/factory";

import type { CORE_PERMISSIONS } from "@repo/core";

import { ForbiddenError } from "#/lib/errors";
import type { AppEnv } from "#/types/app-env";

export const requirePermission = (permission: (typeof CORE_PERMISSIONS)[number]) =>
  createMiddleware<AppEnv>(async (c, next) => {
    if (!c.get("staff").permissions.includes(permission)) {
      throw new ForbiddenError("Your permission role does not allow this");
    }
    await next();
  });
