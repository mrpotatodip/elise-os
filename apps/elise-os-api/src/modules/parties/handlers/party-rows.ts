import { contactMatchKey, taxIdMatchKey } from "@repo/core";

import type { AddressBody, ContactBody, TaxIdBody } from "@repo/contracts";

import type { AppDeps } from "#/lib/app-deps";

export const toContact = (deps: AppDeps, partyId: string, contact: ContactBody) => ({
  id: deps.newId<"Contact">(),
  partyId,
  ...contact,
  matchKey: contactMatchKey(contact.kind, contact.value),
});

export const toAddress = (deps: AppDeps, partyId: string, address: AddressBody) => ({
  id: deps.newId<"Address">(),
  partyId,
  ...address,
});

export const toTaxId = (deps: AppDeps, partyId: string, taxId: TaxIdBody) => ({
  id: deps.newId<"TaxId">(),
  partyId,
  ...taxId,
  matchKey: taxIdMatchKey(taxId.number),
});
