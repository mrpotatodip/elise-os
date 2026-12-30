import { Hono } from "hono";

import { detailPassportAPI, openPassportAPI, setBagTagAPI } from "#/modules/golf/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", openPassportAPI);
app.route("/", detailPassportAPI);
app.route("/", setBagTagAPI);

export default app;
