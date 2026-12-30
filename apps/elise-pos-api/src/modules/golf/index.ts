import { Hono } from "hono";

import {
  createCaddieAPI,
  detailPassportAPI,
  listCaddiesAPI,
  openPassportAPI,
  setBagTagAPI,
  setCaddieAPI,
  setRatingAPI,
  setRoundAPI,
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

export default app;
