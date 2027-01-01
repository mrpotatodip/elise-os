import { RevokedTerminalSchema } from "@repo/contracts";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { openTestApp, type TestApp } from "./harness.ts";
import {
  addStaff,
  addStore,
  addTerminal,
  deviceHeaders,
  exchange,
  NOT_FOUND,
  pair,
  PIN,
  send,
  sessionAt,
  signedIn,
  signInAt,
  type Manager,
} from "./terminal-harness.ts";

const RevokedAnswerSchema = z.object({ data: RevokedTerminalSchema });
const UNAUTHORIZED = { status: 401, body: { data: null, error: { code: "UNAUTHORIZED" } } };
const PIN_NOT_SET = { status: 409, body: { data: null, error: { code: "PIN_NOT_SET" } } };

let test: TestApp;
let clubs = 0;

beforeAll(async () => {
  test = await openTestApp();
});

afterAll(async () => {
  await test.close();
});

const openClub = async () => {
  clubs += 1;
  const email = `manager-${clubs}@example.com`;
  const tenant = await test.addTenant(`Club ${clubs}`, email);
  const manager = await signedIn(test, tenant, email);
  const till = await pair(test, manager, tenant.storeId, "T1");
  return { tenant, manager, till };
};

const revoke = (manager: Manager, terminalId: string) =>
  manager.call("PATCH", `/terminals/${terminalId}`, { status: "revoked" });

const verifiers = async (staffId: string) => {
  const [row] = await test.query(sql`
    select pin_verifier is not null as pin, offline_pin_verifier is not null as offline
    from party_staff where party_id = ${staffId}`);
  return row;
};

const terminalRoutes = () =>
  [
    ...new Set(
      test.app.routes
        .filter((route) => route.path.startsWith("/terminal/") && !route.path.includes("*") && route.method !== "ALL")
        .map((route) => `${route.method} ${route.path}`),
    ),
  ].toSorted();

describe("revoking a terminal", () => {
  it("refuses its credential on every terminal route, staff session or not", async () => {
    const { tenant, manager, till } = await openClub();
    const cashier = await addStaff(manager, tenant, "Cora", [tenant.storeId]);
    const session = await sessionAt(test, till, cashier);
    expect((await revoke(manager, till.id)).status).toBe(200);
    expect(terminalRoutes()).toEqual([
      "DELETE /terminal/staff/:staffId/pin-lock",
      "GET /terminal/copy",
      "GET /terminal/customers",
      "GET /terminal/golf/passports/:orderId",
      "GET /terminal/orders/:orderId",
      "GET /terminal/session",
      "GET /terminal/shifts/current",
      "GET /terminal/staff",
      "GET /terminal/tender-types",
      "PATCH /terminal/golf/passports/:orderId/locker-keys/:loanId",
      "PATCH /terminal/orders/:orderId",
      "PATCH /terminal/orders/:orderId/lines/:lineId",
      "PATCH /terminal/shifts/:shiftId",
      "POST /terminal/customers",
      "POST /terminal/golf/bags",
      "POST /terminal/golf/bags/:bagDropId/release",
      "POST /terminal/golf/passports",
      "POST /terminal/golf/passports/:orderId/locker-keys",
      "POST /terminal/order-groups",
      "POST /terminal/orders",
      "POST /terminal/orders/:orderId/bundles",
      "POST /terminal/orders/:orderId/lines",
      "POST /terminal/orders/:orderId/lines/:lineId/splits",
      "POST /terminal/orders/:orderId/lines/:lineId/transfers",
      "POST /terminal/payments",
      "POST /terminal/session",
      "POST /terminal/shifts",
      "POST /terminal/sync",
      "PUT /terminal/golf/passports/:orderId/bag-tag",
      "PUT /terminal/golf/passports/:orderId/caddie",
      "PUT /terminal/golf/passports/:orderId/cart",
      "PUT /terminal/golf/passports/:orderId/holes",
      "PUT /terminal/golf/passports/:orderId/rating",
      "PUT /terminal/golf/passports/:orderId/round",
    ]);
    const answers = await Promise.all(
      terminalRoutes().map((route) => {
        const [method = "", path = ""] = route.split(" ");
        const body = method === "GET" ? undefined : { staffId: cashier, pin: PIN };
        return send(test, method, path, body, deviceHeaders(till, session));
      }),
    );
    expect(answers).toMatchObject(terminalRoutes().map(() => UNAUTHORIZED));
  });

  it("answers with the revoked terminal, and keeps no verifier or secret in the audit log", async () => {
    const { tenant, manager, till } = await openClub();
    const cashier = await addStaff(manager, tenant, "Cora", [tenant.storeId]);
    expect(await revoke(manager, till.id)).toEqual({
      status: 200,
      body: {
        data: {
          id: till.id,
          storeId: tenant.storeId,
          code: "T1",
          status: "revoked",
          revokedAt: "2027-01-15T02:00:00.000Z",
          pinResetStaffIds: [cashier],
          pinResetStaff: [{ id: cashier, name: "Cora" }],
        },
        error: null,
      },
    });
    const leaks = await test.query(sql`
      select id from audit_log where tenant_id = ${tenant.tenantId}
      and coalesce(before::text, '') || coalesce(after::text, '') ~ 'pbkdf2|credential_hash|pairing_code_hash'`);
    expect(leaks).toEqual([]);
  });

  it("forces a new PIN for every staff member whose verifier it held, at every terminal", async () => {
    const { tenant, manager, till } = await openClub();
    const annex = await addStore(test, tenant);
    const annexTill = await pair(test, manager, annex, "A1");
    const here = await addStaff(manager, tenant, "Here", [tenant.storeId]);
    const everywhere = await addStaff(manager, tenant, "Everywhere", null);
    const elsewhere = await addStaff(manager, tenant, "Elsewhere", [annex]);
    await test.query(sql`update party_staff set offline_pin_verifier = 'approver' where party_id = ${here}`);
    const session = await sessionAt(test, annexTill, everywhere);
    const answer = await revoke(manager, till.id);
    expect(RevokedAnswerSchema.parse(answer.body).data.pinResetStaffIds.toSorted()).toEqual(
      [here, everywhere].toSorted(),
    );
    expect(await Promise.all([here, everywhere, elsewhere].map(verifiers))).toEqual([
      { pin: false, offline: false },
      { pin: false, offline: false },
      { pin: true, offline: false },
    ]);
    expect(await signInAt(test, annexTill, everywhere)).toMatchObject(PIN_NOT_SET);
    expect(await send(test, "GET", "/terminal/session", undefined, deviceHeaders(annexTill, session))).toMatchObject(
      UNAUTHORIZED,
    );
    expect((await signInAt(test, annexTill, elsewhere)).status).toBe(201);
  });

  it("lets a staff member in again once a manager sets a PIN they have not used", async () => {
    const { tenant, manager, till } = await openClub();
    const cashier = await addStaff(manager, tenant, "Cora", [tenant.storeId]);
    await revoke(manager, till.id);
    const next = await pair(test, manager, tenant.storeId, "T2");
    expect(await manager.call("PUT", `/staff/${cashier}/pin`, { pin: PIN })).toMatchObject({
      status: 409,
      body: { data: null, error: { code: "PIN_REUSED" } },
    });
    expect(await signInAt(test, next, cashier)).toMatchObject(PIN_NOT_SET);
    expect((await manager.call("PUT", `/staff/${cashier}/pin`, { pin: "7305" })).status).toBe(200);
    expect((await signInAt(test, next, cashier, "7305")).status).toBe(201);
    expect(await signInAt(test, next, cashier)).toMatchObject({ body: { error: { code: "WRONG_PIN" } } });
  });

  it("still refuses the dead PIN after a second lost terminal", async () => {
    const { tenant, manager, till } = await openClub();
    const second = await pair(test, manager, tenant.storeId, "T2");
    const cashier = await addStaff(manager, tenant, "Cora", [tenant.storeId]);
    await revoke(manager, till.id);
    await revoke(manager, second.id);
    expect(await manager.call("PUT", `/staff/${cashier}/pin`, { pin: PIN })).toMatchObject({
      body: { error: { code: "PIN_REUSED" } },
    });
  });

  it("kills an unused pairing code and resets no PIN, as a terminal never paired held none", async () => {
    const { tenant, manager } = await openClub();
    const cashier = await addStaff(manager, tenant, "Cora", [tenant.storeId]);
    const unpaired = await addTerminal(manager, tenant.storeId, "T2");
    const answer = await revoke(manager, unpaired.id);
    expect(answer).toMatchObject({ status: 200, body: { data: { pinResetStaffIds: [] } } });
    expect(await verifiers(cashier)).toMatchObject({ pin: true });
    expect(await exchange(test, unpaired.pairingCode)).toEqual(NOT_FOUND);
  });

  it("is done once", async () => {
    const { manager, till } = await openClub();
    await revoke(manager, till.id);
    expect(await revoke(manager, till.id)).toMatchObject({
      status: 409,
      body: { data: null, error: { code: "TERMINAL_REVOKED" } },
    });
  });

  it("answers not found for another tenant's terminal, and leaves it and its staff alone", async () => {
    const mine = await openClub();
    const theirs = await openClub();
    const cashier = await addStaff(theirs.manager, theirs.tenant, "Theo", null);
    expect(await revoke(mine.manager, theirs.till.id)).toEqual(NOT_FOUND);
    expect(await verifiers(cashier)).toMatchObject({ pin: true });
    expect((await signInAt(test, theirs.till, cashier)).status).toBe(201);
  });

  it("answers not found to a manager whose stores do not include the terminal's", async () => {
    const { tenant, manager, till } = await openClub();
    const annex = await addStore(test, tenant);
    await test.query(
      sql`update party_staff set store_ids = array[${annex}::uuid] where tenant_id = ${tenant.tenantId}`,
    );
    expect(await revoke(manager, till.id)).toEqual(NOT_FOUND);
    expect((await send(test, "GET", "/terminal/staff", undefined, deviceHeaders(till))).status).toBe(200);
  });
});
