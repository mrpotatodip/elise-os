import {
  CreatedTerminalSchema,
  CreateTerminalBodySchema,
  RevokedTerminalSchema,
  TerminalListItemSchema,
  UpdateTerminalBodySchema,
  type CreateTerminalBody,
} from "@repo/contracts";

import { apiClient } from "#/lib/api-client";

const json = (method: string, body: string): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body,
});

export const dashboardTerminalApi = (send: typeof fetch) => {
  const api = apiClient(send);
  return {
    list: (storeId: string) =>
      api(TerminalListItemSchema.array(), `/terminals?${new URLSearchParams({ storeId }).toString()}`),
    add: (body: CreateTerminalBody) =>
      api(CreatedTerminalSchema, "/terminals", json("POST", JSON.stringify(CreateTerminalBodySchema.parse(body)))),
    revoke: (terminalId: string) =>
      api(
        RevokedTerminalSchema,
        `/terminals/${encodeURIComponent(terminalId)}`,
        json("PATCH", JSON.stringify(UpdateTerminalBodySchema.parse({ status: "revoked" }))),
      ),
  };
};
