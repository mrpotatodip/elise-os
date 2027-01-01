import { parseLocalTime, parseTimeZone } from "@repo/core";

import { idFor } from "./seed.ts";

export const newTenant = (serial: number) => ({
  tenantId: idFor<"Tenant">(serial, 0),
  name: "Harbour Shop",
  currency: "PHP",
  store: {
    id: idFor<"Store">(serial, 1),
    name: "Main",
    timezone: parseTimeZone("Asia/Manila"),
    dayCutoff: parseLocalTime(240),
  },
  modules: [],
  pos: {
    standardPriceListId: idFor<"PriceList">(serial, 6),
    counterChannelId: idFor<"Channel">(serial, 7),
    cashTenderTypeId: idFor<"TenderType">(serial, 9),
  },
  manager: {
    partyId: idFor<"Staff">(serial, 2),
    name: "Ana Reyes",
    roleId: idFor<"Role">(serial, 3),
    login: {
      id: idFor<"Login">(serial, 4),
      accountId: idFor<"Account">(serial, 5),
      email: `Owner-${serial}@Example.com`,
      passwordHash: `hash-${serial}`,
    },
  },
});
