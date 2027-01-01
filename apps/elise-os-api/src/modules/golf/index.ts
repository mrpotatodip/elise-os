import { Hono } from "hono";

import {
  closeLockerKeyAPI,
  createCaddieAPI,
  createMembershipAPI,
  createOutletAPI,
  detailPassportAPI,
  dropBagAPI,
  endMembershipAPI,
  extendRoundAPI,
  lendLockerKeyAPI,
  listCaddiesAPI,
  listMembershipsAPI,
  listOutletsAPI,
  listSkuChargeTypesAPI,
  openPassportAPI,
  readDailyReportAPI,
  releaseBagAPI,
  setBagTagAPI,
  setCaddieAPI,
  setCartAPI,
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
app.route("/", dropBagAPI);
app.route("/", releaseBagAPI);
app.route("/", openPassportAPI);
app.route("/", detailPassportAPI);
app.route("/", setBagTagAPI);
app.route("/", setCaddieAPI);
app.route("/", setCartAPI);
app.route("/", setRoundAPI);
app.route("/", setRatingAPI);
app.route("/", extendRoundAPI);
app.route("/", lendLockerKeyAPI);
app.route("/", closeLockerKeyAPI);

export const golfDashboard = new Hono<AppEnv>();
golfDashboard.route("/", listCaddiesAPI);
golfDashboard.route("/", createCaddieAPI);
golfDashboard.route("/", updateCaddieAPI);
golfDashboard.route("/", listOutletsAPI);
golfDashboard.route("/", createOutletAPI);
golfDashboard.route("/", setTerminalOutletAPI);
golfDashboard.route("/", listSkuChargeTypesAPI);
golfDashboard.route("/", setSkuChargeTypeAPI);
golfDashboard.route("/", readDailyReportAPI);
golfDashboard.route("/", listMembershipsAPI);
golfDashboard.route("/", createMembershipAPI);
golfDashboard.route("/", endMembershipAPI);

export default app;
