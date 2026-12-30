import {
  AcceptInviteBodySchema,
  AcknowledgedSchema,
  CreatedInviteSchema,
  CreateInviteBodySchema,
  type AcceptInviteBody,
  type CreateInviteBody,
} from "@repo/contracts";

import { apiClient } from "#/lib/api-client";

const post = (body: string): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/json" },
  body,
});

export const dashboardInviteApi = (send: typeof fetch) => {
  const api = apiClient(send);
  return {
    create: (staffId: string, body: CreateInviteBody) =>
      api(CreatedInviteSchema, `/staff/${staffId}/invites`, post(JSON.stringify(CreateInviteBodySchema.parse(body)))),
    accept: (body: AcceptInviteBody) =>
      api(AcknowledgedSchema, "/invites/acceptance", post(JSON.stringify(AcceptInviteBodySchema.parse(body)))),
  };
};
