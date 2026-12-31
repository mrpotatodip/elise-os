import {
  CreatedTerminalSchema,
  PairedTerminalSchema,
  StaffSchema,
  StaffSessionSchema,
  type CreatedTerminal,
} from "@repo/contracts";
import { sql } from "drizzle-orm";
import { z } from "zod";

import type { TestApp } from "./harness.ts";

export type Tenant = Awaited<ReturnType<TestApp["addTenant"]>>;
export type Terminal = CreatedTerminal & { readonly credential: string };

export const NOT_FOUND = { status: 404, body: { data: null, error: { code: "NOT_FOUND", message: "Not found" } } };
export const PIN = "4821";

const CreatedAnswerSchema = z.object({ data: CreatedTerminalSchema });
const PairedAnswerSchema = z.object({ data: PairedTerminalSchema });
const StaffAnswerSchema = z.object({ data: StaffSchema });
const SessionAnswerSchema = z.object({ data: StaffSessionSchema });

export async function signedIn(test: TestApp, tenant: Tenant, email: string) {
  const session = await test.signIn(email);
  await session.call("PUT", "/me/tenant", { tenantId: tenant.tenantId });
  return session;
}

export type Manager = Awaited<ReturnType<typeof signedIn>>;

export async function send(
  test: TestApp,
  method: string,
  path: string,
  body?: Record<string, z.core.util.JSONType>,
  headers: Record<string, string> = {},
) {
  const response = await test.app.request(path, {
    method,
    headers: { "content-type": "application/json", ...headers },
    body: body === undefined ? null : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}

export const deviceHeaders = (terminal: Terminal, session?: string) => ({
  authorization: `Bearer ${terminal.credential}`,
  ...(session === undefined ? undefined : { "x-staff-session": session }),
});

export const exchange = (test: TestApp, code: string, extra: Record<string, string> = {}) =>
  send(test, "POST", "/pairings", { code, ...extra });

export async function addTerminal(manager: Manager, storeId: string, code: string) {
  const answer = await manager.call("POST", "/terminals", { storeId, code });
  return CreatedAnswerSchema.parse(answer.body).data;
}

export async function pair(test: TestApp, manager: Manager, storeId: string, code: string): Promise<Terminal> {
  const terminal = await addTerminal(manager, storeId, code);
  const paired = PairedAnswerSchema.parse((await exchange(test, terminal.pairingCode)).body).data;
  return { ...terminal, credential: paired.credential };
}

export async function addStaff(manager: Manager, tenant: Tenant, name: string, storeIds: string[] | null) {
  const body = { name, roleId: tenant.roleId, storeIds, pin: PIN };
  return StaffAnswerSchema.parse((await manager.call("POST", "/staff", body)).body).data.id;
}

export async function addStore(test: TestApp, tenant: Tenant) {
  const storeId = test.deps.newId<"Store">();
  await test.query(sql`
    insert into tenant_stores (tenant_id, id, name, timezone)
    values (${tenant.tenantId}, ${storeId}, 'Annex', 'Asia/Manila')`);
  return storeId;
}

export const signInAt = (test: TestApp, terminal: Terminal, staffId: string, pin: string = PIN) =>
  send(test, "POST", "/terminal/session", { staffId, pin }, deviceHeaders(terminal));

export async function sessionAt(test: TestApp, terminal: Terminal, staffId: string, pin: string = PIN) {
  return SessionAnswerSchema.parse((await signInAt(test, terminal, staffId, pin)).body).data.token;
}
