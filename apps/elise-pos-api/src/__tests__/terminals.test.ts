import { CreatedTerminalSchema, PairedTerminalSchema } from "@repo/contracts";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { openTestApp, type TestApp } from "./harness.ts";
import {
  addStore,
  addTerminal,
  exchange,
  NOT_FOUND,
  pair,
  signedIn,
  type Manager,
  type Tenant,
} from "./terminal-harness.ts";

const CreatedAnswerSchema = z.object({ data: CreatedTerminalSchema });
const PairedAnswerSchema = z.object({ data: PairedTerminalSchema });

let test: TestApp;
let acme: Tenant;
let other: Tenant;
let manager: Manager;

const terminalCount = async () => {
  const [row] = await test.query(sql`select count(*)::int as terminals from tenant_terminals`);
  return row;
};

const create = (storeId: string, code: string) => manager.call("POST", "/terminals", { storeId, code });

beforeAll(async () => {
  test = await openTestApp();
  acme = await test.addTenant("Acme", "acme@example.com");
  other = await test.addTenant("Other", "other@example.com");
  manager = await signedIn(test, acme, "acme@example.com");
});

afterAll(async () => {
  await test.close();
});

describe("POST /terminals", () => {
  it("makes a terminal of a store and gives a one-time pairing code, kept only as a hash", async () => {
    const answer = await create(acme.storeId, "fd1");
    expect(answer).toMatchObject({
      status: 201,
      body: {
        data: { storeId: acme.storeId, code: "FD1", pairingExpiresAt: "2027-01-16T02:00:00.000Z" },
        error: null,
      },
    });
    const { pairingCode } = CreatedAnswerSchema.parse(answer.body).data;
    expect(pairingCode).toMatch(/^[0-9A-HJKMNP-TV-Z]{10}$/u);
    const leaks = await test.query(sql`
      select id from tenant_terminals t where position(${pairingCode} in to_jsonb(t)::text) > 0
      union all select null::uuid from audit_log where position(${pairingCode} in coalesce(after::text, '')) > 0`);
    expect(leaks).toEqual([]);
  });

  it("refuses a code already used in the tenant, which another tenant may use", async () => {
    await addTerminal(manager, acme.storeId, "TEE5");
    expect(await create(acme.storeId, "tee5")).toMatchObject({
      status: 409,
      body: { data: null, error: { code: "CODE_TAKEN" } },
    });
    const theirs = await signedIn(test, other, "other@example.com");
    expect((await theirs.call("POST", "/terminals", { storeId: other.storeId, code: "TEE5" })).status).toBe(201);
  });

  it.each(["", "FD-1", "ABCDEFGHI"])("refuses the code %o, which cannot prefix an order number", async (code) => {
    const answer = await create(acme.storeId, code);
    expect(answer).toMatchObject({ status: 400, body: { data: null, error: { code: "VALIDATION_ERROR" } } });
  });

  it("answers not found for another tenant's store, and writes nothing", async () => {
    const before = await terminalCount();
    expect(await create(other.storeId, "X1")).toEqual(NOT_FOUND);
    expect(await terminalCount()).toEqual(before);
  });

  it("is refused without the terminal permission", async () => {
    const tenant = await test.addTenant("Clerks", "clerk@example.com");
    await test.query(sql`update access_roles set permissions = '{staff.manage}' where tenant_id = ${tenant.tenantId}`);
    const clerk = await signedIn(test, tenant, "clerk@example.com");
    expect(await clerk.call("POST", "/terminals", { storeId: tenant.storeId, code: "C1" })).toMatchObject({
      status: 403,
      body: { data: null, error: { code: "FORBIDDEN" } },
    });
  });
});

describe("POST /pairings", () => {
  it("exchanges a pairing code for a device credential, kept only as a hash", async () => {
    const terminal = await addTerminal(manager, acme.storeId, "P1");
    const answer = await exchange(test, terminal.pairingCode);
    expect(answer).toMatchObject({
      status: 201,
      body: {
        data: { terminal: { id: terminal.id, code: "P1" }, store: { id: acme.storeId, name: "Acme main" } },
        error: null,
      },
    });
    const { credential } = PairedAnswerSchema.parse(answer.body).data;
    const leaks = await test.query(sql`
      select id::text from tenant_terminals t where position(${credential} in to_jsonb(t)::text) > 0
      union all select id::text from audit_log where position(${credential} in coalesce(after::text, '')) > 0`);
    expect(leaks).toEqual([]);
  });

  it("takes a code typed in lower case with a space or a hyphen", async () => {
    const { pairingCode } = await addTerminal(manager, acme.storeId, "P2");
    const typed = `${pairingCode.slice(0, 5)}-${pairingCode.slice(5)}`.toLowerCase();
    expect((await exchange(test, ` ${typed} `)).status).toBe(201);
  });

  it("takes a code once", async () => {
    const { pairingCode } = await addTerminal(manager, acme.storeId, "P3");
    expect((await exchange(test, pairingCode)).status).toBe(201);
    expect(await exchange(test, pairingCode)).toEqual(NOT_FOUND);
  });

  it("refuses an expired code, and one that was never made", async () => {
    const terminal = await addTerminal(manager, acme.storeId, "P4");
    await test.query(sql`
      update tenant_terminals set pairing_expires_at = '2027-01-15T02:00:00Z' where id = ${terminal.id}`);
    expect(await exchange(test, terminal.pairingCode)).toEqual(NOT_FOUND);
    expect(await exchange(test, "0000000000")).toEqual(NOT_FOUND);
  });

  it("takes the tenant and store from the terminal row, whatever the body names", async () => {
    const { pairingCode, id } = await addTerminal(manager, acme.storeId, "P5");
    const answer = await exchange(test, pairingCode, { tenantId: other.tenantId, storeId: other.storeId });
    expect(answer).toMatchObject({ status: 201, body: { data: { store: { id: acme.storeId } } } });
    const paired = await test.query(sql`
      select tenant_id, store_id from tenant_terminals where id = ${id} and credential_hash is not null`);
    expect(paired).toEqual([{ tenant_id: acme.tenantId, store_id: acme.storeId }]);
  });
});

describe("GET /terminals", () => {
  it("lists a store's terminals by code with their status and no pairing code", async () => {
    const annex = await addStore(test, acme);
    const unpaired = await addTerminal(manager, annex, "L2");
    const paired = await pair(test, manager, annex, "L1");
    const revoked = await addTerminal(manager, annex, "L3");
    await manager.call("PATCH", `/terminals/${revoked.id}`, { status: "revoked" });
    expect(await manager.call("GET", `/terminals?storeId=${annex}`)).toEqual({
      status: 200,
      body: {
        data: [
          { id: paired.id, code: "L1", status: "paired", pairingExpiresAt: null },
          { id: unpaired.id, code: "L2", status: "unpaired", pairingExpiresAt: "2027-01-16T02:00:00.000Z" },
          { id: revoked.id, code: "L3", status: "revoked", pairingExpiresAt: null },
        ],
        error: null,
      },
    });
  });

  it("answers not found for another tenant's store", async () => {
    expect(await manager.call("GET", `/terminals?storeId=${other.storeId}`)).toEqual(NOT_FOUND);
  });

  it("is refused without the terminal permission", async () => {
    const tenant = await test.addTenant("Readers", "reader@example.com");
    await test.query(sql`update access_roles set permissions = '{staff.manage}' where tenant_id = ${tenant.tenantId}`);
    const reader = await signedIn(test, tenant, "reader@example.com");
    expect(await reader.call("GET", `/terminals?storeId=${tenant.storeId}`)).toMatchObject({
      status: 403,
      body: { data: null, error: { code: "FORBIDDEN" } },
    });
  });
});
