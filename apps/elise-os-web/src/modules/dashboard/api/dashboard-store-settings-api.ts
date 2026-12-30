import {
  CreateTenderTypeBodySchema,
  HolidaySchema,
  SetHolidayBodySchema,
  TenderTypeSchema,
  type CreateTenderTypeBody,
  type Holiday,
} from "@repo/contracts";

import { apiClient } from "#/lib/api-client";

const json = (method: string, body: string): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body,
});

const holidayPath = (storeId: string, date: string) =>
  `/stores/${encodeURIComponent(storeId)}/holidays/${encodeURIComponent(date)}`;

export const dashboardStoreSettingsApi = (send: typeof fetch) => {
  const api = apiClient(send);
  return {
    setHoliday: (storeId: string, { date, name }: Holiday) =>
      api(HolidaySchema, holidayPath(storeId, date), json("PUT", JSON.stringify(SetHolidayBodySchema.parse({ name })))),
    removeHoliday: (storeId: string, date: string) =>
      api(HolidaySchema, holidayPath(storeId, date), { method: "DELETE" }),
    tenderTypes: () => api(TenderTypeSchema.array(), "/pos/tender-types"),
    addTenderType: (body: CreateTenderTypeBody) =>
      api(TenderTypeSchema, "/pos/tender-types", json("POST", JSON.stringify(CreateTenderTypeBodySchema.parse(body)))),
  };
};
