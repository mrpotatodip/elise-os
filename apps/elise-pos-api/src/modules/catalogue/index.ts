import { Hono } from "hono";

import {
  createBundleAPI,
  createCategoryAPI,
  createModifierGroupAPI,
  createProductAPI,
  createSkuAPI,
  createTaxClassAPI,
  detailBundleAPI,
  detailModifierGroupAPI,
  detailProductAPI,
  offerModifierGroupAPI,
  listCategoriesAPI,
  listModifierGroupsAPI,
  listProductsAPI,
  listTaxClassesAPI,
  updateProductAPI,
  updateSkuAPI,
} from "#/modules/catalogue/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", createCategoryAPI);
app.route("/", createTaxClassAPI);
app.route("/", createProductAPI);
app.route("/", detailProductAPI);
app.route("/", createSkuAPI);
app.route("/", createBundleAPI);
app.route("/", detailBundleAPI);
app.route("/", createModifierGroupAPI);
app.route("/", listModifierGroupsAPI);
app.route("/", detailModifierGroupAPI);
app.route("/", offerModifierGroupAPI);
app.route("/", listCategoriesAPI);
app.route("/", listTaxClassesAPI);
app.route("/", listProductsAPI);
app.route("/", updateProductAPI);
app.route("/", updateSkuAPI);

export default app;
