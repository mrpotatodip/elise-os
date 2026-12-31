import { Hono } from "hono";

import {
  createChannelAPI,
  createPriceListAPI,
  createPriceRowAPI,
  getQuoteAPI,
  listChannelsAPI,
  listPriceListsAPI,
  listPriceRowsAPI,
  updatePriceListAPI,
} from "#/modules/prices/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", listPriceListsAPI);
app.route("/", createPriceListAPI);
app.route("/", updatePriceListAPI);
app.route("/", createPriceRowAPI);
app.route("/", listPriceRowsAPI);
app.route("/", getQuoteAPI);
app.route("/", listChannelsAPI);
app.route("/", createChannelAPI);

export default app;
