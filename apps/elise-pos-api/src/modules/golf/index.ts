import { Hono } from "hono";

import {
  createCaddieAPI,
  createOutletAPI,
  detailPassportAPI,
  listCaddiesAPI,
  listOutletsAPI,
  openPassportAPI,
  setBagTagAPI,
  setCaddieAPI,
  setRatingAPI,
  setRoundAPI,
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

export const golfDashboard = new Hono<AppEnv>();
golfDashboard.route("/", listCaddiesAPI);
golfDashboard.route("/", createCaddieAPI);
golfDashboard.route("/", updateCaddieAPI);
golfDashboard.route("/", listOutletsAPI);
golfDashboard.route("/", createOutletAPI);
golfDashboard.route("/", setTerminalOutletAPI);

export default app;
