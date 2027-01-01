import {
  CreateMembershipBodySchema,
  MembershipListSchema,
  MembershipSchema,
  PartyPageSchema,
  type CreateMembershipBody,
} from "@repo/contracts";

import { apiClient } from "#/lib/api-client";

export const golfMembersApi = (send: typeof fetch) => {
  const api = apiClient(send);
  return {
    list: () => api(MembershipListSchema, "/golf/memberships"),
    customers: (q: string) => api(PartyPageSchema, `/parties?${new URLSearchParams({ q, role: "customer" })}`),
    add: (body: CreateMembershipBody) =>
      api(MembershipSchema, "/golf/memberships", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(CreateMembershipBodySchema.parse(body)),
      }),
    end: (membershipId: string) => api(MembershipSchema, `/golf/memberships/${membershipId}/end`, { method: "POST" }),
  };
};
