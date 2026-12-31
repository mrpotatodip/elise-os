import { Hono } from "hono";

import { createPaymentAPI } from "#/modules/payments/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", createPaymentAPI);

export default app;
