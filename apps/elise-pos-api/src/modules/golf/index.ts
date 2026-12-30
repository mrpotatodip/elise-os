import { Hono } from "hono";

import {
  createOutletAPI,
  detailPassportAPI,
  listOutletsAPI,
  openPassportAPI,
  setBagTagAPI,
  setTerminalOutletAPI,
} from "#/modules/golf/api";
import type { AppEnv } from "#/types/app-env";

// -----
// What the dashboard sets up.
// -----
export const golfSetup = new Hono<AppEnv>();
golfSetup.route("/", listOutletsAPI);
golfSetup.route("/", createOutletAPI);
golfSetup.route("/", setTerminalOutletAPI);

const app = new Hono<AppEnv>();
app.route("/", openPassportAPI);
app.route("/", detailPassportAPI);
app.route("/", setBagTagAPI);

export default app;
