import { Hono } from "hono";

import { createCustomerGroupAPI, listCustomerGroupsAPI, updateCustomerGroupAPI } from "#/modules/customer-groups/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", listCustomerGroupsAPI);
app.route("/", createCustomerGroupAPI);
app.route("/", updateCustomerGroupAPI);

export default app;
