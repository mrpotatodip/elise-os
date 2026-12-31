import { Hono } from "hono";

import { findCustomersAPI, quickAddCustomerAPI } from "#/modules/customers/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", quickAddCustomerAPI);

export const tillCustomers = new Hono<AppEnv>();
tillCustomers.route("/", quickAddCustomerAPI);
tillCustomers.route("/", findCustomersAPI);

export default app;
