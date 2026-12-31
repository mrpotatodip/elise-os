import { Hono } from "hono";

import type { ApiModule } from "#/lib/api-module";
import { listSyncActionsAPI, resolveSyncActionAPI, sendCommandsAPI } from "#/modules/sync/api";
import type { AppEnv } from "#/types/app-env";

export const syncRoutes = (modules: readonly ApiModule[]) => {
  const app = new Hono<AppEnv>();
  app.route("/", sendCommandsAPI(modules));
  return app;
};

export const syncActions = new Hono<AppEnv>();
syncActions.route("/", listSyncActionsAPI);
syncActions.route("/", resolveSyncActionAPI);
