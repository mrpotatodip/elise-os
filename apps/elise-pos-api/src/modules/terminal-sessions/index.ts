import { Hono } from "hono";

import {
  createSessionAPI,
  detailSessionAPI,
  listTerminalStaffAPI,
  unlockStaffAPI,
} from "#/modules/terminal-sessions/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", listTerminalStaffAPI);
app.route("/", createSessionAPI);
app.route("/", detailSessionAPI);
app.route("/", unlockStaffAPI);

export default app;
