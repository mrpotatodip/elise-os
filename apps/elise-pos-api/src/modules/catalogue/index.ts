import { Hono } from "hono";

import {
  createBundleAPI,
  createCategoryAPI,
  createModifierGroupAPI,
  createProductAPI,
  createSkuAPI,
  createTaxClassAPI,
  detailModifierGroupAPI,
  detailProductAPI,
  offerModifierGroupAPI,
} from "#/modules/catalogue/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", createCategoryAPI);
app.route("/", createTaxClassAPI);
app.route("/", createProductAPI);
app.route("/", detailProductAPI);
app.route("/", createSkuAPI);
app.route("/", createBundleAPI);
app.route("/", createModifierGroupAPI);
app.route("/", detailModifierGroupAPI);
app.route("/", offerModifierGroupAPI);

export default app;
