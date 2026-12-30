import { Hono } from "hono";

import {
  addOrderLineAPI,
  createOrderGroupAPI,
  detailOrderAPI,
  openOrderAPI,
  sellBundleAPI,
} from "#/modules/orders/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", openOrderAPI);
app.route("/", detailOrderAPI);
app.route("/", addOrderLineAPI);
app.route("/", sellBundleAPI);
app.route("/", createOrderGroupAPI);

export default app;
