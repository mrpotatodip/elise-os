import { Hono } from "hono";

import { listTenantsAPI, setTenantModuleAPI } from "#/modules/platform/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", listTenantsAPI);
app.route("/", setTenantModuleAPI);

export default app;
