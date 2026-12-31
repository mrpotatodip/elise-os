import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { openTestApp, type TestApp } from "./harness.ts";
import {
  addStaff,
  deviceHeaders,
  NOT_FOUND,
  pair,
  send,
  sessionAt,
  signedIn,
  type Manager,
  type Tenant,
} from "./terminal-harness.ts";

let test: TestApp;
let acme: Tenant;
let manager: Manager;
let cashier: string;
let tills = 0;

beforeAll(async () => {
  test = await openTestApp();
  acme = await test.addTenant("Acme", "acme@example.com");
  manager = await signedIn(test, acme, "acme@example.com");
  cashier = await addStaff(manager, acme, "Cora", [acme.storeId]);
});

afterAll(async () => {
  await test.close();
});

const newTill = async (storeId: string = acme.storeId) => {
  tills += 1;
  const terminal = await pair(test, manager, storeId, `S${tills}`);
  const headers = deviceHeaders(terminal, await sessionAt(test, terminal, cashier));
  return {
    terminal,
    open: (id: string, openingFloat: number) => send(test, "POST", "/terminal/shifts", { id, openingFloat }, headers),
    current: () => send(test, "GET", "/terminal/shifts/current", undefined, headers),
    close: (id: string, body: ReturnType<typeof closing>) =>
      send(test, "PATCH", `/terminal/shifts/${id}`, body, headers),
  };
};

const shiftId = () => test.deps.newId<"Shift">();

describe("opening a shift", () => {
  it("starts it on the terminal with the float and the staff who opened it", async () => {
    const till = await newTill();
    const id = shiftId();
    const shift = {
      id,
      status: "open",
      openingFloat: 200000,
      openedBy: cashier,
      openedAt: "2027-01-15T02:00:00.000Z",
    };
    expect(await till.open(id, 200000)).toEqual({ status: 201, body: { data: shift, error: null } });
    expect(await till.current()).toEqual({ status: 200, body: { data: shift, error: null } });
  });
});

describe("one open shift per terminal", () => {
  it("refuses a second one, and another terminal opens its own", async () => {
    const [first, second] = [await newTill(), await newTill()];
    await first.open(shiftId(), 100000);
    expect(await first.open(shiftId(), 100000)).toMatchObject({
      status: 409,
      body: { data: null, error: { code: "SHIFT_ALREADY_OPEN" } },
    });
    expect((await second.open(shiftId(), 100000)).status).toBe(201);
  });

  it("answers a resent open with the shift it opened", async () => {
    const till = await newTill();
    const id = shiftId();
    const opened = await till.open(id, 150000);
    expect(await till.open(id, 150000)).toEqual(opened);
  });

  it("refuses a shift ID that another terminal used", async () => {
    const [first, second] = [await newTill(), await newTill()];
    const id = shiftId();
    await first.open(id, 100000);
    expect(await second.open(id, 100000)).toMatchObject({
      status: 409,
      body: { data: null, error: { code: "SHIFT_ID_TAKEN" } },
    });
  });
});

const closing = (countedCash: number, reason: string = "Short on coins") => ({
  status: "closed",
  commandId: test.deps.newId<"Command">(),
  countedCash,
  reason,
});

describe("closing a shift", () => {
  it("records the count, the variance against expected cash and the reason, and who closed it", async () => {
    const till = await newTill();
    const relief = await addStaff(manager, acme, "Rey", [acme.storeId]);
    const id = shiftId();
    await till.open(id, 200000);
    const reliefHeaders = deviceHeaders(till.terminal, await sessionAt(test, till.terminal, relief));
    expect(await send(test, "PATCH", `/terminal/shifts/${id}`, closing(199500), reliefHeaders)).toEqual({
      status: 200,
      body: {
        data: {
          id,
          status: "closed",
          openingFloat: 200000,
          openedBy: cashier,
          openedAt: "2027-01-15T02:00:00.000Z",
          closedBy: relief,
          closedAt: "2027-01-15T02:00:00.000Z",
          countedCash: 199500,
          expectedCash: 200000,
          variance: -500,
          reason: "Short on coins",
        },
        error: null,
      },
    });
    expect(await till.current()).toEqual(NOT_FOUND);
    expect((await till.open(shiftId(), 199500)).status).toBe(201);
  });

  it("answers a resent close with the same result, and refuses another close", async () => {
    const till = await newTill();
    const id = shiftId();
    await till.open(id, 100000);
    const command = closing(100000);
    const closed = await till.close(id, command);
    expect(await till.close(id, command)).toEqual(closed);
    expect(await till.close(id, closing(90000))).toMatchObject({
      status: 409,
      body: { data: null, error: { code: "SHIFT_CLOSED" } },
    });
  });

  it("asks for a reason", async () => {
    const till = await newTill();
    const id = shiftId();
    await till.open(id, 100000);
    expect(await till.close(id, closing(100000, "  "))).toMatchObject({
      status: 400,
      body: { data: null, error: { code: "VALIDATION_ERROR" } },
    });
  });
});

describe("another terminal's shift", () => {
  it("is not found by a close from another terminal of the same store", async () => {
    const [mine, next] = [await newTill(), await newTill()];
    const id = shiftId();
    await mine.open(id, 100000);
    expect(await next.close(id, closing(100000))).toEqual(NOT_FOUND);
    expect(await next.current()).toEqual(NOT_FOUND);
    expect((await mine.current()).status).toBe(200);
  });
});

describe("another tenant's shift", () => {
  const theirShiftId = () => test.deps.newId<"Shift">();
  let theirId: string;
  let theirCurrent: () => ReturnType<typeof send>;

  beforeAll(async () => {
    const other = await test.addTenant("Other", "other@example.com");
    const theirManager = await signedIn(test, other, "other@example.com");
    const theirCashier = await addStaff(theirManager, other, "Theo", null);
    const theirTill = await pair(test, theirManager, other.storeId, "T1");
    const headers = deviceHeaders(theirTill, await sessionAt(test, theirTill, theirCashier));
    theirId = theirShiftId();
    await send(test, "POST", "/terminal/shifts", { id: theirId, openingFloat: 5000 }, headers);
    theirCurrent = () => send(test, "GET", "/terminal/shifts/current", undefined, headers);
  });

  it("is not found as the current shift of a terminal with none open", async () => {
    const till = await newTill();
    expect(await till.current()).toEqual(NOT_FOUND);
  });

  it("is not found by a close, and stays open", async () => {
    const till = await newTill();
    expect(await till.close(theirId, closing(5000))).toEqual(NOT_FOUND);
    expect(await theirCurrent()).toMatchObject({ status: 200, body: { data: { id: theirId, status: "open" } } });
  });

  it("is left alone by an open that reuses its ID", async () => {
    const till = await newTill();
    expect(await till.open(theirId, 70000)).toMatchObject({
      status: 201,
      body: { data: { openingFloat: 70000, openedBy: cashier } },
    });
    expect(await theirCurrent()).toMatchObject({ body: { data: { id: theirId, openingFloat: 5000 } } });
  });
});

describe("shifts of a tenant with the POS off", () => {
  it("answer that the module is off", async () => {
    const till = await newTill();
    await test.query(sql`update tenant_modules set enabled = false where tenant_id = ${acme.tenantId}`);
    const answer = await till.open(shiftId(), 100000);
    await test.query(sql`update tenant_modules set enabled = true where tenant_id = ${acme.tenantId}`);
    expect(answer).toMatchObject({ status: 403, body: { data: null, error: { code: "MODULE_OFF" } } });
  });
});
