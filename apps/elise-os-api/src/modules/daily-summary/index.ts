import { Hono } from "hono";

import { readDailySummaryAPI } from "#/modules/daily-summary/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", readDailySummaryAPI);

export default app;
