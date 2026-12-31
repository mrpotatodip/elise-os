import { useMutation } from "@tanstack/react-query";

import type { AcceptInviteBody, CreateInviteBody } from "@repo/contracts";

import { useDashboardApi } from "./use-dashboard-api.ts";

export function useDashboardInviteActions() {
  const api = useDashboardApi();
  return {
    createInvite: useMutation({
      meta: { silent: true },
      mutationFn: ({ staffId, body }: { staffId: string; body: CreateInviteBody }) => api.invites.create(staffId, body),
    }),
    acceptInvite: useMutation({
      meta: { silent: true },
      mutationFn: (body: AcceptInviteBody) => api.invites.accept(body),
    }),
  };
}
