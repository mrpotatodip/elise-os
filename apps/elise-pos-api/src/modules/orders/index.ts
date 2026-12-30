import { Hono } from "hono";

import {
  addOrderLineAPI,
  createOrderGroupAPI,
  detailOrderAPI,
  moveOrderLineAPI,
  openOrderAPI,
  sellBundleAPI,
  splitOrderLineAPI,
  voidOrderAPI,
  voidOrderLineAPI,
} from "#/modules/orders/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", openOrderAPI);
app.route("/", detailOrderAPI);
app.route("/", addOrderLineAPI);
app.route("/", sellBundleAPI);
app.route("/", createOrderGroupAPI);
app.route("/", voidOrderLineAPI);
app.route("/", splitOrderLineAPI);
app.route("/", moveOrderLineAPI);
app.route("/", voidOrderAPI);

export default app;
