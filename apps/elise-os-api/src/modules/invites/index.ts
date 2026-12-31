import { Hono } from "hono";

import { acceptInviteAPI } from "#/modules/invites/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", acceptInviteAPI);

export default app;
