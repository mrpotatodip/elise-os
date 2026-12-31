import { Hono } from "hono";

import { createTenderTypeAPI, listTenderTypesAPI, listTillTenderTypesAPI } from "#/modules/tender-types/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", listTenderTypesAPI);
app.route("/", createTenderTypeAPI);

export const tillTenderTypes = new Hono<AppEnv>();
tillTenderTypes.route("/", listTillTenderTypesAPI);

export default app;
