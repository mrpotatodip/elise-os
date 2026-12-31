import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { lineEvents, switchModule, unpayable, WITH_FAKE } from "./fake-module.ts";
import { openTestApp, type TestApp } from "./harness.ts";
import { type Business, newBusiness, newTill, refused, sent } from "./sync-harness.ts";
import { send } from "./terminal-harness.ts";

let test: TestApp;
let acme: Business;

beforeAll(async () => {
  test = await openTestApp(undefined, WITH_FAKE);
  acme = await newBusiness(test, "Acme");
  await switchModule(test, acme.tenant.tenantId, "fake", true);
});

afterAll(async () => {
  await test.close();
});

const LineSchema = z.object({ body: z.record(z.string(), z.json()) });

type Till = Awaited<ReturnType<typeof newTill>>;

const fakeSell = (till: Till, orderId: string, over: { refuse?: boolean } = {}) => {
  const { body } = LineSchema.parse(till.line(orderId));
  return till.command("fake.sell", { orderId, body, refuse: over.refuse ?? false });
};

const moduleOff = { status: 403, body: { data: null, error: { code: "MODULE_OFF" } } };
const answered = (route: string) => ({ status: 200, body: { data: { route }, error: null } });

describe("a module's routes", () => {
  it("answer a tenant that has the module on, and refuse one that has it off", async () => {
    const business = await newBusiness(test, "Delta");
    const till = await newTill(test, business);
    const headers = await till.signedInHeaders();
    const atTill = () => send(test, "GET", "/terminal/fake/ping", undefined, headers);
    const inDashboard = () => business.manager.call("GET", "/fake/ping");

    await switchModule(test, business.tenant.tenantId, "fake", true);
    expect(await atTill()).toMatchObject(answered("terminal"));
    expect(await inDashboard()).toMatchObject(answered("dashboard"));

    await switchModule(test, business.tenant.tenantId, "fake", false);
    expect(await atTill()).toMatchObject(moduleOff);
    expect(await inDashboard()).toMatchObject(moduleOff);
  });
});

const heard = ({ lineId }: { lineId: string }) => lineEvents.filter((event) => event.includes(lineId));

describe("a module's line hooks", () => {
  it("hear of added and split lines only while the module is on", async () => {
    const business = await newBusiness(test, "Echo");
    const till = await newTill(test, business);
    const sellAndSplit = async () => {
      const [orderId, lineId, partId] = [till.id(), till.id(), till.id()];
      await till.sync(
        till.openOrder(orderId),
        till.line(orderId, { id: lineId, quantity: 2 }),
        till.command("order.split_line", { orderId, lineId, body: { version: 2, newLineId: partId, quantity: 1 } }),
      );
      return { orderId, lineId, partId };
    };
    await switchModule(test, business.tenant.tenantId, "fake", true);
    const on = await sellAndSplit();
    expect(heard(on)).toEqual([
      ["added", on.orderId, on.lineId],
      ["split", on.lineId, on.partId],
    ]);

    await switchModule(test, business.tenant.tenantId, "fake", false);
    expect(heard(await sellAndSplit())).toEqual([]);
  });
});

describe("a module's part of the terminal copy", () => {
  it("is under the module's name, and only while the module is on", async () => {
    const business = await newBusiness(test, "Foxtrot");
    const till = await newTill(test, business);
    const headers = await till.signedInHeaders();
    const download = () => send(test, "GET", "/terminal/copy", undefined, headers);
    const { storeId } = business.tenant;

    await switchModule(test, business.tenant.tenantId, "fake", true);
    expect(await download()).toMatchObject({ status: 200, body: { data: { fake: { storeId } } } });

    await switchModule(test, business.tenant.tenantId, "fake", false);
    expect(await download()).toMatchObject({ status: 200, body: { data: { fake: null, golf: null } } });
  });
});

describe("a module's payment check", () => {
  // -----
  // An open order of 1000 that the fake module refuses payment of, and an open
  // shift to take it on.
  // -----
  const unpayableOrder = async (name: string) => {
    const business = await newBusiness(test, name);
    const till = await newTill(test, business);
    const [shiftId, orderId] = [till.id(), till.id()];
    await till.sync(till.openShift(shiftId), till.openOrder(orderId), till.line(orderId));
    unpayable.add(orderId);
    await switchModule(test, business.tenant.tenantId, "fake", true);
    return { business, till, shiftId, orderId };
  };

  const payNow = async (till: Till, shiftId: string, orderId: string) => {
    const allocations = [{ orderId, kind: "charge", amount: 1000, version: 2 }];
    const { body } = LineSchema.parse(till.sale(shiftId, orderId, 1000, { allocations }));
    return send(test, "POST", "/terminal/payments", body, await till.signedInHeaders());
  };

  it("refuses a direct payment with its message, only while the module is on", async () => {
    const { business, till, shiftId, orderId } = await unpayableOrder("Golfer");

    expect(await payNow(till, shiftId, orderId)).toMatchObject({
      status: 409,
      body: { error: { code: "FAKE_UNPAID", message: "The fake module refuses this payment" } },
    });

    await switchModule(test, business.tenant.tenantId, "fake", false);
    expect(await payNow(till, shiftId, orderId)).toMatchObject({ status: 201 });
    expect(await till.read(orderId)).toMatchObject({ status: "paid" });
  });

  it("keeps a payment synced from a terminal off the order, only while the module is on", async () => {
    const { business, till, shiftId, orderId } = await unpayableOrder("Hotel");
    const held = till.sale(shiftId, orderId, 1000);

    expect(await till.sync(held)).toEqual([sent(held, ["FAKE_UNPAID", "PAYMENT_UNALLOCATED"])]);
    expect(await till.read(orderId)).toMatchObject({ status: "open" });

    await switchModule(test, business.tenant.tenantId, "fake", false);
    const taken = till.sale(shiftId, orderId, 1000);
    expect(await till.sync(taken)).toEqual([sent(taken)]);
    expect(await till.read(orderId)).toMatchObject({ status: "paid" });
  });
});

describe("a module's sync action", () => {
  it("runs in the same transaction as the POS command it calls", async () => {
    const till = await newTill(test, acme);
    const orderId = till.id();
    const open = till.openOrder(orderId);
    const undone = fakeSell(till, orderId, { refuse: true });
    const kept = fakeSell(till, orderId);
    expect(await till.sync(open, undone, kept)).toEqual([sent(open), refused(undone, "FAKE_REFUSED"), sent(kept)]);
    expect(await till.read(orderId)).toMatchObject({ total: 1000, version: 2 });
  });

  it("is refused by itself while the module is off, and the dashboard shows it", async () => {
    const business = await newBusiness(test, "Bravo");
    const till = await newTill(test, business);
    const orderId = till.id();
    const open = till.openOrder(orderId);
    const queued = fakeSell(till, orderId);
    const line = till.line(orderId);
    await switchModule(test, business.tenant.tenantId, "fake", false);
    expect(await till.sync(open, queued, line)).toEqual([sent(open), refused(queued, "MODULE_OFF"), sent(line)]);
    const path = `/pos/stores/${business.tenant.storeId}/sync-actions`;
    expect(await business.manager.call("GET", path)).toMatchObject({
      status: 200,
      body: { data: [{ commandId: queued.commandId, type: "fake.sell", code: "MODULE_OFF" }] },
    });
  });

  it("of the POS is refused and recorded while the POS is off, and the rest of the queue applies", async () => {
    const business = await newBusiness(test, "Golf-less");
    const till = await newTill(test, business);
    const open = till.openOrder(till.id());
    const customer = till.command("customer.add", { body: { partyId: till.id(), name: "Pat Player" } });
    const shift = till.openShift(till.id());
    await switchModule(test, business.tenant.tenantId, "pos", false);

    expect(await till.sync(open, customer, shift)).toEqual([
      refused(open, "MODULE_OFF"),
      sent(customer),
      refused(shift, "MODULE_OFF"),
    ]);

    await switchModule(test, business.tenant.tenantId, "pos", true);
    const path = `/pos/stores/${business.tenant.storeId}/sync-actions`;
    expect(await business.manager.call("GET", path)).toMatchObject({
      status: 200,
      body: {
        data: expect.arrayContaining([
          expect.objectContaining({ commandId: open.commandId, code: "MODULE_OFF" }),
          expect.objectContaining({ commandId: shift.commandId, code: "MODULE_OFF" }),
        ]),
      },
    });
  });
});
