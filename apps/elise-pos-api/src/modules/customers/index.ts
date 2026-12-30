import { Hono } from "hono";

import { quickAddCustomerAPI } from "#/modules/customers/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", quickAddCustomerAPI);

export default app;
