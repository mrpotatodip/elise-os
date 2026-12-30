import {
  CaddieListSchema,
  CaddieSchema,
  CreateCaddieBodySchema,
  UpdateCaddieBodySchema,
  type CreateCaddieBody,
  type UpdateCaddieBody,
} from "@repo/contracts";

import { apiClient } from "#/lib/api-client";

const json = (method: string, body: string): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body,
});

export const golfCaddiesApi = (send: typeof fetch) => {
  const api = apiClient(send);
  return {
    list: () => api(CaddieListSchema, "/golf/caddies"),
    add: (body: CreateCaddieBody) =>
      api(CaddieSchema, "/golf/caddies", json("POST", JSON.stringify(CreateCaddieBodySchema.parse(body)))),
    change: (caddieId: string, body: UpdateCaddieBody) =>
      api(CaddieSchema, `/golf/caddies/${caddieId}`, json("PATCH", JSON.stringify(UpdateCaddieBodySchema.parse(body)))),
  };
};
