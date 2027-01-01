import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import type { CreateMembershipBody } from "@repo/contracts";

import { useDashboardTenantId } from "#/modules/dashboard";

import { golfMembersApi } from "../api/golf-members-api.ts";
import { golfKeys } from "./golf-keys.ts";

export const golfMemberQueries = {
  members: (send: typeof fetch, tenantId: string) =>
    queryOptions({ queryKey: golfKeys.members(tenantId), queryFn: () => golfMembersApi(send).list() }),
  customers: (send: typeof fetch, tenantId: string, q: string) =>
    queryOptions({
      queryKey: golfKeys.memberCustomers(tenantId, q),
      queryFn: () => golfMembersApi(send).customers(q),
      enabled: q !== "",
    }),
};

export const useGolfMembers = (send: typeof fetch) => useQuery(golfMemberQueries.members(send, useDashboardTenantId()));

export const useGolfMemberCustomers = (send: typeof fetch, q: string) =>
  useQuery(golfMemberQueries.customers(send, useDashboardTenantId(), q));

export function useGolfMemberActions(send: typeof fetch) {
  const [api] = useState(() => golfMembersApi(send));
  const queryClient = useQueryClient();
  const tenantId = useDashboardTenantId();
  const reread = () => queryClient.invalidateQueries({ queryKey: golfKeys.members(tenantId) });

  const addMember = useMutation({ mutationFn: (body: CreateMembershipBody) => api.add(body), onSuccess: reread });
  const endMember = useMutation({ mutationFn: (membershipId: string) => api.end(membershipId), onSuccess: reread });
  return { addMember, endMember };
}
