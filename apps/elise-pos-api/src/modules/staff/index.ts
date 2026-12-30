import { Hono } from "hono";

import { createInviteAPI, createStaffAPI, setStaffPinAPI, updateStaffAPI } from "#/modules/staff/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", createStaffAPI);
app.route("/", setStaffPinAPI);
app.route("/", updateStaffAPI);
app.route("/", createInviteAPI);

export default app;
