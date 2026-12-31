import { Hono } from "hono";

import { createPairingAPI } from "#/modules/pairings/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", createPairingAPI);

export default app;
