import {
  ChannelSchema,
  CreateChannelBodySchema,
  CreatePriceListBodySchema,
  CreatePriceRowBodySchema,
  CustomerGroupSchema,
  PriceListSchema,
  PriceRowListItemSchema,
  PriceRowSchema,
  QuoteSchema,
  UpdatePriceListBodySchema,
  type CreateChannelBody,
  type CreatePriceListBody,
  type CreatePriceRowBody,
  type QuoteQuery,
  type UpdatePriceListBody,
} from "@repo/contracts";

import { apiClient } from "#/lib/api-client";

const json = (method: string, body: string): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body,
});

const listPath = (listId: string) => `/pos/price-lists/${encodeURIComponent(listId)}`;

export const dashboardPriceApi = (send: typeof fetch) => {
  const api = apiClient(send);
  return {
    lists: () => api(PriceListSchema.array(), "/pos/price-lists"),
    addList: (body: CreatePriceListBody) =>
      api(PriceListSchema, "/pos/price-lists", json("POST", JSON.stringify(CreatePriceListBodySchema.parse(body)))),
    updateList: (listId: string, body: UpdatePriceListBody) =>
      api(PriceListSchema, listPath(listId), json("PATCH", JSON.stringify(UpdatePriceListBodySchema.parse(body)))),
    rows: (listId: string) => api(PriceRowListItemSchema.array(), `${listPath(listId)}/price-rows`),
    addRow: (listId: string, body: CreatePriceRowBody) =>
      api(
        PriceRowSchema,
        `${listPath(listId)}/price-rows`,
        json("POST", JSON.stringify(CreatePriceRowBodySchema.parse(body))),
      ),
    channels: () => api(ChannelSchema.array(), "/pos/channels"),
    addChannel: (body: CreateChannelBody) =>
      api(ChannelSchema, "/pos/channels", json("POST", JSON.stringify(CreateChannelBodySchema.parse(body)))),
    customerGroups: () => api(CustomerGroupSchema.array(), "/customer-groups"),
    quote: (query: QuoteQuery) => {
      const search = new URLSearchParams({ skuId: query.skuId, storeId: query.storeId, soldAt: query.soldAt });
      if (query.customerGroupId !== undefined) search.set("customerGroupId", query.customerGroupId);
      if (query.channelId !== undefined) search.set("channelId", query.channelId);
      return api(QuoteSchema, `/pos/quote?${search.toString()}`);
    },
  };
};
