import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { openTestApp, type TestApp } from "./harness.ts";
import { AT, newBusiness, newTill, sent, type Business } from "./sync-harness.ts";
import { addStore, NOT_FOUND, signedIn } from "./terminal-harness.ts";

let test: TestApp;
let acme: Business;
let globex: Business;
let closedId: string;
let openId: string;
let closedCode: string;
let openCode: string;

const DATE = "2027-01-15";
const list = (business: Business, date: string = DATE, storeId: string = business.tenant.storeId) =>
  business.manager.call("GET", `/pos/stores/${storeId}/shifts?date=${date}`);
const read = (business: Business, shiftId: string) => business.manager.call("GET", `/pos/shifts/${shiftId}`);

const closed = () => ({
  id: closedId,
  status: "closed",
  businessDate: DATE,
  terminalCode: closedCode,
  openedByName: "Cora",
  openedAt: AT,
  timezone: "Asia/Manila",
  openingFloat: 500,
  closedByName: "Cora",
  closedAt: AT,
  cashSales: 1000,
  paidIn: 200,
  payouts: 300,
  countedCash: 1350,
  expectedCash: 1400,
  variance: -50,
  reason: "Short",
});

const open = () => ({
  id: openId,
  status: "open",
  businessDate: DATE,
  terminalCode: openCode,
  openedByName: "Cora",
  openedAt: AT,
  timezone: "Asia/Manila",
  openingFloat: 700,
});

async function sendAll(till: Awaited<ReturnType<typeof newTill>>, commands: Parameters<typeof till.sync>) {
  expect(await till.sync(...commands)).toEqual(
    commands.map((command) => sent({ commandId: String(command.commandId) })),
  );
}

beforeAll(async () => {
  test = await openTestApp();
  acme = await newBusiness(test, "Acme");
  globex = await newBusiness(test, "Globex");

  const till = await newTill(test, acme);
  closedCode = till.terminal.code;
  closedId = till.id();
  const orderId = till.id();
  const cashMove = (kind: string, amount: number) =>
    till.command("payment.record", {
      shiftId: closedId,
      body: { id: till.id(), kind, tenderTypeId: acme.cash, amount, reason: "Change", payeeCategory: "bank" },
    });
  const commands = [
    till.openShift(closedId, { body: { id: closedId, openingFloat: 500 } }),
    till.openOrder(orderId),
    till.line(orderId),
    till.sale(closedId, orderId, 1000),
    cashMove("paid_in", 200),
    cashMove("payout", -300),
    till.command("shift.close", { shiftId: closedId, body: { countedCash: 1350, reason: "Short" } }),
  ];
  await sendAll(till, commands);

  const second = await newTill(test, acme);
  openCode = second.terminal.code;
  openId = second.id();
  await second.sync(second.openShift(openId, { body: { id: openId, openingFloat: 700 } }));
});

afterAll(async () => {
  await test.close();
});

describe("the shifts of a store", () => {
  it("lists a closed shift with its cash, count and variance, and an open one with no expected cash", async () => {
    const answer = await list(acme);
    expect(answer).toEqual({ status: 200, body: { data: [closed(), open()], error: null } });
  });

  it("reads one shift as it is listed", async () => {
    expect(await read(acme, closedId)).toEqual({ status: 200, body: { data: closed(), error: null } });
    expect(await read(acme, openId)).toEqual({ status: 200, body: { data: open(), error: null } });
  });

  // -----
  // 03:59 in Manila is before the store's 04:00 cut-off, so it is the day before.
  // -----
  it("lists a shift by the business date of the time it opened", async () => {
    const till = await newTill(test, acme);
    const earlyId = till.id();
    await till.sync(till.openShift(earlyId, { at: "2027-01-13T19:59:00.000Z" }));

    expect((await list(acme, "2027-01-13")).body).toMatchObject({ data: [{ id: earlyId }] });
    expect((await list(acme, "2027-01-14")).body).toMatchObject({ data: [] });
  });

  it("finds no store or shift of another tenant", async () => {
    expect(await list(globex, DATE, acme.tenant.storeId)).toEqual(NOT_FOUND);
    expect(await read(globex, closedId)).toEqual(NOT_FOUND);
  });

  it("finds no store or shift outside the staff member's stores", async () => {
    const annex = await addStore(test, acme.tenant);
    await test.query(sql`
      update party_staff set store_ids = array[${annex}]::uuid[] where party_id = ${acme.tenant.managerId}`);
    const answers = [await list(acme), await read(acme, closedId)];
    await test.query(sql`update party_staff set store_ids = null where party_id = ${acme.tenant.managerId}`);
    expect(answers).toEqual([NOT_FOUND, NOT_FOUND]);
  });

  it("is refused to a role without report.view", async () => {
    await test.query(sql`
      update access_roles set permissions = array_remove(permissions, 'report.view')
      where tenant_id = ${acme.tenant.tenantId}`);
    const forbidden = { status: 403, body: { data: null, error: { code: "FORBIDDEN" } } };
    expect(await list(acme)).toMatchObject(forbidden);
    expect(await read(acme, closedId)).toMatchObject(forbidden);
  });
});

describe("a new tenant's Manager", () => {
  it("holds report.view", async () => {
    const tenant = await test.addTenant("Initech", "initech@example.com");
    const session = await signedIn(test, tenant, "initech@example.com");
    expect((await session.call("GET", "/me")).body).toMatchObject({
      data: { permissions: expect.arrayContaining(["report.view"]) },
    });
  });
});
