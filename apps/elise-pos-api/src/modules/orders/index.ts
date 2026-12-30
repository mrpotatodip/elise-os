import { Hono } from "hono";

import { addOrderLineAPI, createOrderGroupAPI, detailOrderAPI, openOrderAPI } from "#/modules/orders/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", openOrderAPI);
app.route("/", detailOrderAPI);
app.route("/", addOrderLineAPI);
app.route("/", createOrderGroupAPI);

export default app;
