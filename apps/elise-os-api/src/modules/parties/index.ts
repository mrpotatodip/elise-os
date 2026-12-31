import { Hono } from "hono";

import {
  addAddressAPI,
  addContactAPI,
  addRelationshipAPI,
  addTaxIdAPI,
  createPartyAPI,
  detailPartyAPI,
  endRelationshipAPI,
  listPartiesAPI,
  setCustomerAPI,
  updatePartyAPI,
} from "#/modules/parties/api";
import type { AppEnv } from "#/types/app-env";

const app = new Hono<AppEnv>();
app.route("/", listPartiesAPI);
app.route("/", createPartyAPI);
app.route("/", detailPartyAPI);
app.route("/", updatePartyAPI);
app.route("/", addContactAPI);
app.route("/", addAddressAPI);
app.route("/", addTaxIdAPI);
app.route("/", addRelationshipAPI);
app.route("/", endRelationshipAPI);
app.route("/", setCustomerAPI);

export default app;
