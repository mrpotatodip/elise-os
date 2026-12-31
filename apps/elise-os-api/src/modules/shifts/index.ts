import { Hono } from "hono";

import {
  currentShiftAPI,
  detailShiftAPI,
  listStoreShiftsAPI,
  openShiftAPI,
  updateShiftAPI,
} from "#/modules/shifts/api";
import type { AppEnv } from "#/types/app-env";

export const shiftReports = new Hono<AppEnv>();
shiftReports.route("/", listStoreShiftsAPI);
shiftReports.route("/", detailShiftAPI);

const app = new Hono<AppEnv>();
app.route("/", openShiftAPI);
app.route("/", currentShiftAPI);
app.route("/", updateShiftAPI);

export default app;
