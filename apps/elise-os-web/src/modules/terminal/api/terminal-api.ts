import {
  PairedTerminalSchema,
  PairTerminalBodySchema,
  SignInStaffBodySchema,
  StaffSessionSchema,
  TerminalStaffListItemSchema,
  type SignInStaffBody,
} from "@repo/contracts";

import { apiClient } from "#/lib/api-client";

const bearer = (credential: string) => ({ authorization: `Bearer ${credential}` });

const post = (body: string, headers: Record<string, string> = {}): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/json", ...headers },
  body,
});

export function terminalApi(send: typeof fetch) {
  const call = apiClient(send);
  return {
    pair: (code: string) =>
      call(PairedTerminalSchema, "/pairings", post(JSON.stringify(PairTerminalBodySchema.parse({ code })))),
    listStaff: (credential: string) =>
      call(TerminalStaffListItemSchema.array(), "/terminal/staff", { headers: bearer(credential) }),
    signIn: (credential: string, body: SignInStaffBody) =>
      call(
        StaffSessionSchema,
        "/terminal/session",
        post(JSON.stringify(SignInStaffBodySchema.parse(body)), bearer(credential)),
      ),
  };
}

export type TerminalApi = ReturnType<typeof terminalApi>;
