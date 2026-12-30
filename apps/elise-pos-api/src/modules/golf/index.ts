import { Hono } from "hono";

import {
  closeLockerKeyAPI,
  detailPassportAPI,
  lendLockerKeyAPI,
  openPassportAPI,
  setSkuChargeTypeAPI,
} from "#/modules/golf/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", openPassportAPI);
app.route("/", detailPassportAPI);
app.route("/", lendLockerKeyAPI);
app.route("/", closeLockerKeyAPI);

// -----
// The dashboard's golf routes.
// -----
export const golfSetup = new Hono<AppEnv>();
golfSetup.route("/", setSkuChargeTypeAPI);

export default app;
