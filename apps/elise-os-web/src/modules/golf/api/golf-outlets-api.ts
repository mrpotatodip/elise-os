import {
  CreateOutletBodySchema,
  OutletSchema,
  SetTerminalOutletBodySchema,
  StoreOutletsSchema,
  TerminalOutletSchema,
  type CreateOutletBody,
} from "@repo/contracts";

import { apiClient } from "#/lib/api-client";

const json = (method: string, body: string): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body,
});

export const golfOutletsApi = (send: typeof fetch) => {
  const api = apiClient(send);
  return {
    list: (storeId: string) => api(StoreOutletsSchema, `/golf/outlets?storeId=${storeId}`),
    add: (body: CreateOutletBody) =>
      api(OutletSchema, "/golf/outlets", json("POST", JSON.stringify(CreateOutletBodySchema.parse(body)))),
    assign: (terminalId: string, outletId: string | null) =>
      api(
        TerminalOutletSchema,
        `/golf/outlets/terminals/${terminalId}`,
        json("PUT", JSON.stringify(SetTerminalOutletBodySchema.parse({ outletId }))),
      ),
  };
};
