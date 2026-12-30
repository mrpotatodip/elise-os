import { Hono } from "hono";

import { listSyncActionsAPI, resolveSyncActionAPI, sendCommandsAPI } from "#/modules/sync/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", sendCommandsAPI);

export const syncActions = new Hono<AppEnv>();
syncActions.route("/", listSyncActionsAPI);
syncActions.route("/", resolveSyncActionAPI);

export default app;
