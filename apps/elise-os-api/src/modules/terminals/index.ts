import { Hono } from "hono";

import { createTerminalAPI, listTerminalsAPI, updateTerminalAPI } from "#/modules/terminals/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", listTerminalsAPI);
app.route("/", createTerminalAPI);
app.route("/", updateTerminalAPI);

export default app;
