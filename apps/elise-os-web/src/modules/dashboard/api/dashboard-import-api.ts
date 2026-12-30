import { CreateImportBodySchema, ImportResultSchema, type CreateImportBody } from "@repo/contracts";

import { apiClient, json } from "#/lib/api-client";

export const dashboardImportApi = (send: typeof fetch) => {
  const api = apiClient(send);
  return (body: CreateImportBody) =>
    api(ImportResultSchema, "/pos/imports", json("POST", JSON.stringify(CreateImportBodySchema.parse(body))));
};
