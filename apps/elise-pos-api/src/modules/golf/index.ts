import { Hono } from "hono";

import { requirePermission } from "#/lib/require-permission";
import {
  closeLockerKeyAPI,
  createCaddieAPI,
  createOutletAPI,
  detailPassportAPI,
  extendRoundAPI,
  lendLockerKeyAPI,
  listCaddiesAPI,
  listOutletsAPI,
  listSkuChargeTypesAPI,
  openPassportAPI,
  readDailyReportAPI,
  setBagTagAPI,
  setCaddieAPI,
  setRatingAPI,
  setRoundAPI,
  setSkuChargeTypeAPI,
  setTerminalOutletAPI,
  updateCaddieAPI,
} from "#/modules/golf/api";
import type { AppEnv } from "#/types/app-env";

// -----
// The default export serves a terminal; `golfDashboard` serves the dashboard.
// -----
const app = new Hono<AppEnv>();
app.route("/", openPassportAPI);
app.route("/", detailPassportAPI);
app.route("/", setBagTagAPI);
app.route("/", setCaddieAPI);
app.route("/", setRoundAPI);
app.route("/", setRatingAPI);
app.route("/", extendRoundAPI);
app.route("/", lendLockerKeyAPI);
app.route("/", closeLockerKeyAPI);

export const golfDashboard = new Hono<AppEnv>();
golfDashboard.use("/outlets/*", requirePermission("terminal.manage"));
golfDashboard.use("/skus/*", requirePermission("catalogue.manage"));
golfDashboard.route("/", listCaddiesAPI);
golfDashboard.route("/", createCaddieAPI);
golfDashboard.route("/", updateCaddieAPI);
golfDashboard.route("/", listOutletsAPI);
golfDashboard.route("/", createOutletAPI);
golfDashboard.route("/", setTerminalOutletAPI);
golfDashboard.route("/", listSkuChargeTypesAPI);
golfDashboard.route("/", setSkuChargeTypeAPI);
golfDashboard.route("/", readDailyReportAPI);

export default app;
