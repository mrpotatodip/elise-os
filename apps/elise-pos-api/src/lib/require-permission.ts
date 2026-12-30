import { createMiddleware } from "hono/factory";

import type { CorePermission } from "@repo/core";
import type { GolfPermission } from "@repo/golf";
import type { PosPermission } from "@repo/pos";

import { ForbiddenError } from "#/lib/errors";
import type { AppEnv } from "#/types/app-env";

export const requirePermission = (permission: CorePermission | PosPermission | GolfPermission) =>
  createMiddleware<AppEnv>(async (c, next) => {
    if (!c.get("staff").permissions.includes(permission)) {
      throw new ForbiddenError("Your permission role does not allow this");
    }
    await next();
  });
