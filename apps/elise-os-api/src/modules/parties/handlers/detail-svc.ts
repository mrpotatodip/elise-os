import { Effect } from "effect";
import { insertAddresses, insertContacts, insertTaxIds, setCustomerGroup } from "@repo/db";

import type { AddressBody, ContactBody, Party, TaxIdBody } from "@repo/contracts";
import type { StaffContext, Tx } from "@repo/db";

import type { AppDeps } from "#/lib/app-deps";
import { type WriteError, writeQuery } from "#/lib/write-query";

import { toAddress, toContact, toTaxId } from "./party-rows";
import { getPartySvc } from "./party-svc";

const addThenReadSvc = (
  tx: Tx,
  staff: StaffContext,
  partyId: string,
  add: () => Promise<void>,
): Effect.Effect<Party, WriteError> => writeQuery(add).pipe(Effect.andThen(getPartySvc(tx, staff, partyId)));

export const setCustomerSvc = (
  tx: Tx,
  staff: StaffContext,
  partyId: string,
  customerGroupId: string | null,
): Effect.Effect<Party, WriteError> =>
  addThenReadSvc(tx, staff, partyId, () => setCustomerGroup(tx, staff.tenantId, partyId, customerGroupId));

export const addContactSvc = (
  deps: AppDeps,
  tx: Tx,
  staff: StaffContext,
  partyId: string,
  body: ContactBody,
): Effect.Effect<Party, WriteError> =>
  addThenReadSvc(tx, staff, partyId, () => insertContacts(tx, staff.tenantId, [toContact(deps, partyId, body)]));

export const addAddressSvc = (
  deps: AppDeps,
  tx: Tx,
  staff: StaffContext,
  partyId: string,
  body: AddressBody,
): Effect.Effect<Party, WriteError> =>
  addThenReadSvc(tx, staff, partyId, () => insertAddresses(tx, staff.tenantId, [toAddress(deps, partyId, body)]));

export const addTaxIdSvc = (
  deps: AppDeps,
  tx: Tx,
  staff: StaffContext,
  partyId: string,
  body: TaxIdBody,
): Effect.Effect<Party, WriteError> =>
  addThenReadSvc(tx, staff, partyId, () => insertTaxIds(tx, staff.tenantId, [toTaxId(deps, partyId, body)]));
