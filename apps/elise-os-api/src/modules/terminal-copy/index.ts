import { Hono } from "hono";

import { getTerminalCopyAPI } from "#/modules/terminal-copy/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", getTerminalCopyAPI);

export default app;
