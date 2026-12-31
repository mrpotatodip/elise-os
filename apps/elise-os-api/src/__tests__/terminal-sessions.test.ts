import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { terminalStaff } from "#/lib/terminal-session";

import { NOW, openTestApp, type TestApp } from "./harness.ts";
import {
  addStaff,
  addStore,
  deviceHeaders,
  NOT_FOUND,
  pair,
  send,
  sessionAt,
  signedIn,
  signInAt,
  type Manager,
  type Tenant,
  type Terminal,
} from "./terminal-harness.ts";

let test: TestApp;
let acme: Tenant;
let other: Tenant;
let manager: Manager;
let annex: string;
let till: Terminal;
let annexTill: Terminal;
let theirTill: Terminal;
let cashier: string;
let annexCashier: string;
let theirCashier: string;

const SettingsSchema = z.object({ rows: z.array(z.record(z.string(), z.string())) });
const UNAUTHORIZED = { status: 401, body: { data: null, error: { code: "UNAUTHORIZED" } } };

const whoAt = (terminal: Terminal, session?: string) =>
  send(test, "GET", "/terminal/session", undefined, deviceHeaders(terminal, session));

beforeAll(async () => {
  test = await openTestApp((app) => {
    app.get("/terminal/settings-test", terminalStaff, async (c) => {
      const found = await c.get("tx").execute(sql`
        select current_setting('app.tenant_id', true) as tenant, current_setting('app.store_ids', true) as stores,
          current_setting('app.terminal_id', true) as terminal, current_setting('app.staff_id', true) as staff`);
      return c.json({ data: SettingsSchema.parse(found).rows[0], error: null });
    });
  });
  acme = await test.addTenant("Acme", "acme@example.com");
  other = await test.addTenant("Other", "other@example.com");
  manager = await signedIn(test, acme, "acme@example.com");
  annex = await addStore(test, acme);
  till = await pair(test, manager, acme.storeId, "T1");
  annexTill = await pair(test, manager, annex, "A1");
  cashier = await addStaff(manager, acme, "Cora", [acme.storeId]);
  annexCashier = await addStaff(manager, acme, "Andy", [annex]);
  const theirs = await signedIn(test, other, "other@example.com");
  theirTill = await pair(test, theirs, other.storeId, "T1");
  theirCashier = await addStaff(theirs, other, "Theo", null);
});

afterAll(async () => {
  await test.close();
});

describe("GET /terminal/staff", () => {
  it("lists the active staff allowed at the terminal's store, and no other", async () => {
    const leaver = await addStaff(manager, acme, "Lea", [acme.storeId]);
    await manager.call("PATCH", `/staff/${leaver}`, { status: "ended" });
    expect(await send(test, "GET", "/terminal/staff", undefined, deviceHeaders(till))).toEqual({
      status: 200,
      body: {
        data: [
          { id: cashier, name: "Cora" },
          { id: acme.managerId, name: "Manager" },
        ],
        error: null,
      },
    });
  });

  it("is refused without a device credential, or with one never given", async () => {
    const answers = await Promise.all([
      send(test, "GET", "/terminal/staff"),
      send(test, "GET", "/terminal/staff", undefined, { authorization: "Bearer nope" }),
    ]);
    expect(answers).toMatchObject([UNAUTHORIZED, UNAUTHORIZED]);
  });
});

describe("POST /terminal/session", () => {
  it("signs in a staff member allowed at the terminal's store with the staff PIN", async () => {
    expect(await signInAt(test, till, cashier)).toMatchObject({
      status: 201,
      body: { data: { staff: { id: cashier, name: "Cora" }, expiresAt: "2027-01-15T14:00:00.000Z" }, error: null },
    });
  });

  it("refuses a wrong PIN", async () => {
    expect(await signInAt(test, till, cashier, "1111")).toMatchObject({
      status: 401,
      body: { data: null, error: { code: "WRONG_PIN" } },
    });
  });

  it("refuses a staff member not allowed at the terminal's store", async () => {
    expect(await signInAt(test, till, annexCashier)).toEqual(NOT_FOUND);
    expect((await signInAt(test, annexTill, annexCashier)).status).toBe(201);
  });

  it("refuses an ended staff member, even before the end time", async () => {
    const leaver = await addStaff(manager, acme, "Gone", null);
    await manager.call("PATCH", `/staff/${leaver}`, { status: "ended", endedAt: "2027-01-31T00:00:00.000Z" });
    expect(await signInAt(test, till, leaver)).toEqual(NOT_FOUND);
  });

  it("asks a staff member with no PIN to have one set", async () => {
    expect(await signInAt(test, till, acme.managerId)).toMatchObject({
      status: 409,
      body: { data: null, error: { code: "PIN_NOT_SET" } },
    });
  });

  it("answers not found for another tenant's staff, whatever the body names", async () => {
    const body = { staffId: theirCashier, pin: "4821", tenantId: other.tenantId, storeId: other.storeId };
    expect(await send(test, "POST", "/terminal/session", body, deviceHeaders(till))).toEqual(NOT_FOUND);
  });
});

describe("a terminal session", () => {
  it("says who is signed in, at which terminal and store", async () => {
    const session = await sessionAt(test, till, cashier);
    expect(await whoAt(till, session)).toEqual({
      status: 200,
      body: { data: { staff: { id: cashier, name: "Cora" }, terminalId: till.id, storeId: acme.storeId }, error: null },
    });
  });

  it("runs with the terminal's one store, the terminal and the staff set", async () => {
    const wide = await addStaff(manager, acme, "Wide", null);
    const headers = deviceHeaders(till, await sessionAt(test, till, wide));
    expect(await send(test, "GET", `/terminal/settings-test?tenantId=${other.tenantId}`, undefined, headers)).toEqual({
      status: 200,
      body: {
        data: { tenant: acme.tenantId, stores: `{${acme.storeId}}`, terminal: till.id, staff: wide },
        error: null,
      },
    });
  });

  it("is refused with no staff session, a changed one, or one of another terminal", async () => {
    const wide = await addStaff(manager, acme, "Roams", null);
    const session = await sessionAt(test, till, wide);
    const answers = await Promise.all([
      whoAt(till),
      whoAt(till, `${session.slice(0, -1)}${session.endsWith("A") ? "B" : "A"}`),
      whoAt(till, session.replace(wide, cashier)),
      whoAt(annexTill, session),
      whoAt(theirTill, session),
    ]);
    expect(answers).toMatchObject([UNAUTHORIZED, UNAUTHORIZED, UNAUTHORIZED, UNAUTHORIZED, UNAUTHORIZED]);
  });

  it("ends when the staff role ends or the staff PIN changes", async () => {
    const leaver = await addStaff(manager, acme, "Leaves", null);
    const changer = await addStaff(manager, acme, "Changes", null);
    const sessions = [await sessionAt(test, till, leaver), await sessionAt(test, till, changer)];
    await manager.call("PATCH", `/staff/${leaver}`, { status: "ended" });
    await manager.call("PUT", `/staff/${changer}/pin`, { pin: "7777" });
    expect(await Promise.all(sessions.map((session) => whoAt(till, session)))).toMatchObject([
      UNAUTHORIZED,
      UNAUTHORIZED,
    ]);
  });

  it("ends after twelve hours", async () => {
    const session = await sessionAt(test, till, cashier);
    Object.assign(test.deps, { now: () => NOW + 12 * 60 * 60 * 1000 });
    const answer = await whoAt(till, session);
    Object.assign(test.deps, { now: () => NOW });
    expect(answer).toMatchObject(UNAUTHORIZED);
  });
});
