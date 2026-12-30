import {
  AddressBodySchema,
  ContactBodySchema,
  CreateCustomerGroupBodySchema,
  CreatedPartySchema,
  CreatePartyBodySchema,
  CustomerGroupSchema,
  PartyPageSchema,
  PartySchema,
  SetCustomerBodySchema,
  TaxIdBodySchema,
  UpdateCustomerGroupBodySchema,
  UpdatePartyBodySchema,
  type AddressBody,
  type ContactBody,
  type CreateCustomerGroupBody,
  type CreatePartyBody,
  type TaxIdBody,
  type UpdatePartyBody,
} from "@repo/contracts";

import { apiClient } from "#/lib/api-client";

const json = (method: string, body: string): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body,
});

const party = (partyId: string) => `/parties/${encodeURIComponent(partyId)}`;

export const dashboardCustomerApi = (send: typeof fetch) => {
  const api = apiClient(send);
  return {
    list: (q: string, page: number) => {
      const search = new URLSearchParams({ role: "customer", page: String(page) });
      if (q) search.set("q", q);
      return api(PartyPageSchema, `/parties?${search.toString()}`);
    },
    read: (partyId: string) => api(PartySchema, party(partyId)),
    add: (body: CreatePartyBody) =>
      api(CreatedPartySchema, "/parties", json("POST", JSON.stringify(CreatePartyBodySchema.parse(body)))),
    update: (partyId: string, body: UpdatePartyBody) =>
      api(PartySchema, party(partyId), json("PATCH", JSON.stringify(UpdatePartyBodySchema.parse(body)))),
    addContact: (partyId: string, body: ContactBody) =>
      api(PartySchema, `${party(partyId)}/contacts`, json("POST", JSON.stringify(ContactBodySchema.parse(body)))),
    addAddress: (partyId: string, body: AddressBody) =>
      api(PartySchema, `${party(partyId)}/addresses`, json("POST", JSON.stringify(AddressBodySchema.parse(body)))),
    addTaxId: (partyId: string, body: TaxIdBody) =>
      api(PartySchema, `${party(partyId)}/tax-ids`, json("POST", JSON.stringify(TaxIdBodySchema.parse(body)))),
    setGroup: (partyId: string, customerGroupId: string | null) =>
      api(
        PartySchema,
        `${party(partyId)}/customer`,
        json("PUT", JSON.stringify(SetCustomerBodySchema.parse({ customerGroupId }))),
      ),
    groups: () => api(CustomerGroupSchema.array(), "/customer-groups"),
    addGroup: (body: CreateCustomerGroupBody) =>
      api(
        CustomerGroupSchema,
        "/customer-groups",
        json("POST", JSON.stringify(CreateCustomerGroupBodySchema.parse(body))),
      ),
    makeDefaultGroup: (groupId: string) =>
      api(
        CustomerGroupSchema,
        `/customer-groups/${encodeURIComponent(groupId)}`,
        json("PATCH", JSON.stringify(UpdateCustomerGroupBodySchema.parse({ isDefault: true }))),
      ),
  };
};
