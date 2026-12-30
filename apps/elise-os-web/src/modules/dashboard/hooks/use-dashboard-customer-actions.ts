import { useMutation, useQueryClient } from "@tanstack/react-query";

import type {
  AddressBody,
  ContactBody,
  CreateCustomerGroupBody,
  CreatePartyBody,
  TaxIdBody,
  UpdatePartyBody,
} from "@repo/contracts";

import { useDashboardApi } from "./use-dashboard-api.ts";
import { dashboardCustomerKeys } from "./use-dashboard-customers.ts";
import { useDashboardMe } from "./use-dashboard.ts";

export function useDashboardCustomerActions() {
  const api = useDashboardApi();
  const tenantId = useDashboardMe().data?.tenantId ?? "";
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: dashboardCustomerKeys.all(tenantId) });

  return {
    addCustomer: useMutation({ mutationFn: (body: CreatePartyBody) => api.customers.add(body), onSuccess }),
    updateCustomer: useMutation({
      mutationFn: (change: { partyId: string; body: UpdatePartyBody }) =>
        api.customers.update(change.partyId, change.body),
      onSuccess,
    }),
    addContact: useMutation({
      mutationFn: (change: { partyId: string; body: ContactBody }) =>
        api.customers.addContact(change.partyId, change.body),
      onSuccess,
    }),
    addAddress: useMutation({
      mutationFn: (change: { partyId: string; body: AddressBody }) =>
        api.customers.addAddress(change.partyId, change.body),
      onSuccess,
    }),
    addTaxId: useMutation({
      mutationFn: (change: { partyId: string; body: TaxIdBody }) => api.customers.addTaxId(change.partyId, change.body),
      onSuccess,
    }),
    setGroup: useMutation({
      mutationFn: (change: { partyId: string; groupId: string | null }) =>
        api.customers.setGroup(change.partyId, change.groupId),
      onSuccess,
    }),
    addGroup: useMutation({ mutationFn: (body: CreateCustomerGroupBody) => api.customers.addGroup(body), onSuccess }),
    makeDefaultGroup: useMutation({
      mutationFn: (groupId: string) => api.customers.makeDefaultGroup(groupId),
      onSuccess,
    }),
  };
}
