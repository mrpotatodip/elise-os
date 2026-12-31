import { Hono } from "hono";

import { signInAPI, signOutAPI } from "#/modules/auth/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", signInAPI);
app.route("/", signOutAPI);

export default app;
