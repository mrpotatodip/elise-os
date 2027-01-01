import {
  AcknowledgedSchema,
  PairedTerminalSchema,
  PairTerminalBodySchema,
  SignInStaffBodySchema,
  StaffSessionSchema,
  TerminalStaffListItemSchema,
  SyncAnswerSchema,
  type QueuedCommand,
  type SignInStaffBody,
} from "@repo/contracts";

import { apiClient } from "#/lib/api-client";
import type { WebModules } from "#/modules/shared";
import { WEB_MODULES } from "#/wiring";

import { terminalSchemas } from "../utils/terminal-module-set.ts";

type SyncRequest = { readonly heldPriceVersion?: number | undefined; readonly commands: readonly QueuedCommand[] };

const bearer = (credential: string) => ({ authorization: `Bearer ${credential}` });

const post = (body: string, headers: Record<string, string> = {}): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/json", ...headers },
  body,
});

// -----
// A request on a connection that neither answers nor fails is given up, so the
// queue is tried again and selling is never held up by it. The copy is large and
// is given longer: a far database takes over 10 s to answer it.
// -----
const COPY_TIMEOUT = 60_000;
const SIGN_IN_TIMEOUT = 10_000;
const SEND_TIMEOUT = 30_000;

export function terminalApi(send: typeof fetch, modules: WebModules = WEB_MODULES) {
  const call = apiClient(send);
  const schemas = terminalSchemas(modules);
  return {
    copy: (credential: string) =>
      call(schemas.copy, "/terminal/copy", {
        headers: bearer(credential),
        signal: AbortSignal.timeout(COPY_TIMEOUT),
      }),
    sync: (credential: string, body: SyncRequest) =>
      call(SyncAnswerSchema, "/terminal/sync", {
        ...post(JSON.stringify(schemas.syncBody.parse(body)), bearer(credential)),
        signal: AbortSignal.timeout(SEND_TIMEOUT),
      }),
    pair: (code: string) =>
      call(PairedTerminalSchema, "/pairings", post(JSON.stringify(PairTerminalBodySchema.parse({ code })))),
    listStaff: (credential: string) =>
      call(TerminalStaffListItemSchema.array(), "/terminal/staff", {
        headers: bearer(credential),
        signal: AbortSignal.timeout(SIGN_IN_TIMEOUT),
      }),
    signIn: (credential: string, body: SignInStaffBody) =>
      call(StaffSessionSchema, "/terminal/session", {
        ...post(JSON.stringify(SignInStaffBodySchema.parse(body)), bearer(credential)),
        signal: AbortSignal.timeout(SIGN_IN_TIMEOUT),
      }),
    unlockPin: (credential: string, staffSession: string, staffId: string) =>
      call(AcknowledgedSchema, `/terminal/staff/${encodeURIComponent(staffId)}/pin-lock`, {
        method: "DELETE",
        headers: { ...bearer(credential), "x-staff-session": staffSession },
        signal: AbortSignal.timeout(SIGN_IN_TIMEOUT),
      }),
  };
}

export type TerminalApi = ReturnType<typeof terminalApi>;
