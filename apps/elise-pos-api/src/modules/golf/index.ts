import { Hono } from "hono";

import { detailPassportAPI, openPassportAPI } from "#/modules/golf/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", openPassportAPI);
app.route("/", detailPassportAPI);

export default app;
