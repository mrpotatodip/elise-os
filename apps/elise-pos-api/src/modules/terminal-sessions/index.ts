import { Hono } from "hono";

import { createSessionAPI, detailSessionAPI, listTerminalStaffAPI } from "#/modules/terminal-sessions/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", listTerminalStaffAPI);
app.route("/", createSessionAPI);
app.route("/", detailSessionAPI);

export default app;
