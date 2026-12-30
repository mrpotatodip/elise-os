import { CreateImportBodySchema, ImportResultSchema, type CreateImportBody } from "@repo/contracts";

import { apiClient } from "#/lib/api-client";

export const dashboardImportApi = (send: typeof fetch) => {
  const api = apiClient(send);
  return (body: CreateImportBody) =>
    api(ImportResultSchema, "/pos/imports", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(CreateImportBodySchema.parse(body)),
    });
};
