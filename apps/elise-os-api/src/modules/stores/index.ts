import { Hono } from "hono";

import { detailStoreAPI, listStoresAPI, removeHolidayAPI, setHolidayAPI } from "#/modules/stores/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", listStoresAPI);
app.route("/", detailStoreAPI);
app.route("/", setHolidayAPI);
app.route("/", removeHolidayAPI);

export default app;
