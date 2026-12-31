import { Hono } from "hono";

import {
  createInviteAPI,
  createStaffAPI,
  listStaffAPI,
  setStaffPinAPI,
  unlockStaffPinAPI,
  updateStaffAPI,
} from "#/modules/staff/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", listStaffAPI);
app.route("/", createStaffAPI);
app.route("/", setStaffPinAPI);
app.route("/", updateStaffAPI);
app.route("/", createInviteAPI);
app.route("/", unlockStaffPinAPI);

export default app;
