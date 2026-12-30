import { Hono } from "hono";

import { createImportAPI } from "#/modules/imports/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", createImportAPI);

export default app;
