import { Hono } from "hono";

import { getMeAPI, selectTenantAPI } from "#/modules/me/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", getMeAPI);
app.route("/", selectTenantAPI);

export default app;
