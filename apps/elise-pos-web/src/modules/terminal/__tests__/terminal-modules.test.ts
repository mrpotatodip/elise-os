import type { QueuedCommand, TerminalCopy } from "@repo/contracts";
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it } from "vitest";

import { WEB_MODULES } from "#/wiring";

import { terminalApi } from "../api/terminal-api.ts";
import type { QueueEntry } from "../schemas/terminal-queue.ts";
import { actionWords } from "../utils/terminal-action-words.ts";
import { queueAction, type TillAction } from "../utils/terminal-actions.ts";
import { deviceStore } from "../utils/terminal-device-store.ts";
import { paymentRefusalOf } from "../utils/terminal-payment-check.ts";
import { syncTerminal } from "../utils/terminal-sync.ts";
import { tillView } from "../utils/terminal-view.ts";
import { writeDeviceRecord } from "./device-records.ts";
import { fakeApi, PAIRED } from "./fake-api.ts";
import { IDS } from "./fake-copy.ts";
import { fakeLocks } from "./fake-locks.ts";
import { CopyPartSchema, fakeCommand, fakeModule, stampOf } from "./fake-module.ts";

const STAFF = "01900000-0000-7000-8000-00000000000a";
const ORDER = "01900000-0000-7000-8000-0000000000f1";
const AT = Date.parse("2027-01-15T02:00:00Z");

const modules = {
  ...WEB_MODULES,
  fake: { terminal: fakeModule("fake", "Stamp the order first") },
  other: { terminal: fakeModule("other", "The other module says no") },
};

// -----
// The server with the fake module on: it takes the stamp and holds it in the
// next terminal copy.
// -----
const server = () =>
  fakeApi({
    commands: [fakeCommand("fake")],
    accepted: (copy: TerminalCopy, command: QueuedCommand) => {
      const stamp = stampOf(command, "fake");
      if (stamp === null) return null;
      const part = CopyPartSchema.parse(Object.entries(copy).find(([key]) => key === "fake")?.[1]);
      const held = { fake: { stamped: [...(part?.stamped ?? []), stamp.orderId] } };
      return { ...copy, ...held };
    },
  });

const till = async (parts: { readonly fake?: object | null; readonly other?: object | null }) => {
  const api = server();
  api.data.copy = { ...api.data.copy, ...parts };
  const store = deviceStore(new IDBFactory(), modules);
  await store.savePairing(PAIRED);
  await store.updateTill((found) => ({ ...found, copy: api.data.copy }));
  const act = (action: TillAction | { readonly type: string; readonly orderId: string }) =>
    store.updateTill(queueAction(modules)(action, { staffId: STAFF, terminalCode: "FD1" }, AT));
  const view = async () => {
    const { copy, queue } = await store.readTill();
    if (copy === null) throw new Error("No terminal copy");
    const orders = tillView(copy, queue, modules).orders;
    const [order] = orders;
    if (order === undefined) throw new Error("No order");
    return { copy, order };
  };
  await act({ type: "shift.open", openingFloat: 0 });
  await act({ type: "order.open", orderId: ORDER, customerId: null, externalId: "" });
  return { api, store, act, view };
};

const addBall = { type: "item.add", orderId: ORDER, skuId: IDS.ball, choiceIds: [], note: "" } as const;
const cash = { tenderTypeId: IDS.cash, tendered: 25050, reference: "" };
const pay = { type: "order.pay", orderIds: [ORDER], ...cash } as const;

describe("a module's own action on the register", () => {
  it("shows on the order offline, and is sent later once", async () => {
    const { api, store, act, view } = await till({ fake: { stamped: [] } });
    await act({ type: "fake.stamp", orderId: ORDER });
    expect((await view()).order.parts["fake"]).toEqual({ stamps: 1, lines: 0 });
    expect((await store.readTill()).kept["fake"]).toEqual({ count: 1 });

    await syncTerminal(terminalApi(api.send, modules), store, fakeLocks(), PAIRED);

    const { queue } = await store.readTill();
    expect(queue.map((entry) => [entry.command.type, entry.status])).toEqual([
      ["shift.open", "sent"],
      ["order.open", "sent"],
      ["fake.stamp", "sent"],
    ]);
    expect((await view()).order.parts["fake"]).toEqual({ stamps: 1, lines: 0 });
  });
});

describe("a module's payment check on the register", () => {
  it("answers with the first refusal in list order", async () => {
    const { act, view } = await till({ fake: { stamped: [] }, other: { stamped: [] } });
    await act(addBall);
    const { copy, order } = await view();
    expect(paymentRefusalOf(modules, copy, order)).toEqual({
      code: "fake_UNSTAMPED",
      message: "Stamp the order first",
    });
    await expect(act(pay)).rejects.toThrow("Stamp the order first");
    await act({ type: "fake.stamp", orderId: ORDER });
    await expect(act(pay)).rejects.toThrow("The other module says no");
  });

  it("blocks one payment for several orders, naming the order refused", async () => {
    const second = "01900000-0000-7000-8000-0000000000f4";
    const { act } = await till({ fake: { stamped: [] }, other: null });
    await act(addBall);
    await act({ type: "fake.stamp", orderId: ORDER });
    await act({ type: "order.open", orderId: second, customerId: null, externalId: "" });
    await act({ ...addBall, orderId: second });
    const both = { ...pay, orderIds: [ORDER, second], tendered: 50100 };
    await expect(act(both)).rejects.toThrow("FD1-00002: Stamp the order first");
  });

  it("is not asked while the module is off", async () => {
    const { act } = await till({ fake: null, other: null });
    await act(addBall);
    await expect(act(pay)).resolves.toMatchObject({ queue: { length: 4 } });
  });
});

describe("a module's order line hook on the register", () => {
  it.each([
    ["on", { stamped: [] }, { stamps: 0, lines: 1 }],
    ["off", null, undefined],
  ])("is told of added lines only while the module is %s", async (_, fake, part) => {
    const { act, view } = await till({ fake });
    await act(addBall);
    expect((await view()).order.parts["fake"]).toEqual(part);
  });
});

describe("a module's paid orders on the register", () => {
  const second = "01900000-0000-7000-8000-0000000000f4";
  const openSecond = { type: "order.open", orderId: second, customerId: null, externalId: "" } as const;

  it("stay while the module keeps them, and are settled with the open ones", async () => {
    const { act, store } = await till({ fake: { stamped: [] } });
    await act(addBall);
    await act({ type: "fake.stamp", orderId: ORDER });
    await act(pay);
    await act(openSecond);
    const { copy, queue } = await store.readTill();
    if (copy === null) throw new Error("No terminal copy");
    expect(tillView(copy, queue, modules).orders).toMatchObject([
      { id: ORDER, closed: true },
      { id: second, closed: false, parts: { fake: { waiting: 1 } } },
    ]);
  });

  it("come back from the module's part of the terminal copy", async () => {
    const paid = {
      id: second,
      number: "FD1-00009",
      status: "paid",
      customerId: null,
      externalId: "77",
      channelId: null,
      version: 3,
      paid: 100,
      linkedOrderId: null,
      lines: [],
    };
    const { store } = await till({ fake: { stamped: [second], closedOrders: [paid] } });
    const { copy, queue } = await store.readTill();
    if (copy === null) throw new Error("No terminal copy");
    expect(tillView(copy, queue, modules).orders).toContainEqual(
      expect.objectContaining({ id: second, number: "FD1-00009", closed: true }),
    );
  });

  it("answer with the module's words when another order takes their external ID", async () => {
    const { act } = await till({ fake: { stamped: [] } });
    await act({ ...openSecond, externalId: "77" });
    await act({ type: "fake.stamp", orderId: second });
    const third = { ...openSecond, orderId: "01900000-0000-7000-8000-0000000000f5", externalId: "77" };
    await expect(act(third)).rejects.toThrow("Card FD1-00002 already has this number");
  });
});

// -----
// The records as the release before modules were wired wrote them.
// -----
describe("golf actions queued before an update", () => {
  it("are read, sent and counted on from the same device records", async () => {
    const api = fakeApi();
    const golf = {
      passports: [],
      caddies: [],
      members: [],
      bags: [],
      closedOrders: [],
      lostKeySkuId: null,
      feeSkuIds: [],
      feeSkus: [],
    };
    api.data.copy = { ...api.data.copy, golf };
    const databases = new IDBFactory();
    const before = deviceStore(databases);
    await before.savePairing(PAIRED);
    const signed = { staffId: STAFF, at: "2027-01-15T01:00:00.000Z" };
    const kept = { label: "Kept", status: "waiting", code: null, flags: [], inCopy: false };
    const body = { id: ORDER, number: "FD1-00001", playerId: STAFF, passportNumber: "270115-FD1-003" };
    const opened = { ...signed, commandId: ORDER, type: "golf.open_passport", body: { ...body, paperSerial: "A-1" } };
    const loan = { id: "01900000-0000-7000-8000-0000000000f2", keyNumber: "12" };
    const lent = { ...signed, commandId: loan.id, type: "golf.lend_locker_key", orderId: ORDER, body: loan };
    await writeDeviceRecord(databases, "copy", api.data.copy);
    await writeDeviceRecord(
      databases,
      "queue",
      [opened, lent].map((command) => ({ ...kept, command })),
    );
    await writeDeviceRecord(databases, "counter", 1);
    await writeDeviceRecord(databases, "passport-count", { date: "2027-01-15", count: 3 });

    const store = deviceStore(databases);
    const open = { type: "passport.open", orderId: "01900000-0000-7000-8000-0000000000f3", playerId: STAFF } as const;
    const details = {
      paperSerial: "A-2",
      holes: null,
      cartNumber: null,
      teeTime: null,
      caddieId: null,
      bagDropId: null,
    };
    await store.updateTill(
      queueAction(WEB_MODULES)({ ...open, ...details }, { staffId: STAFF, terminalCode: "FD1" }, AT),
    );
    await syncTerminal(terminalApi(api.send), store, fakeLocks(), PAIRED);

    expect(api.received.map((command) => command.type)).toEqual([
      "golf.open_passport",
      "golf.lend_locker_key",
      "golf.open_passport",
    ]);
    expect(api.received.at(-1)).toMatchObject({ body: { number: "FD1-00002", passportNumber: "270115-FD1-004" } });
  });
});

describe("a module's words for a refused action", () => {
  it("says why the server refused it", () => {
    const entry: QueueEntry = {
      command: { commandId: ORDER, staffId: STAFF, at: "2027-01-15T02:00:00Z", type: "fake.stamp" },
      label: "Stamp FD1-00001",
      status: "refused",
      code: "FAKE_REFUSED",
      flags: [],
      inCopy: false,
      seen: false,
    };
    expect(actionWords(entry, modules)).toBe("Stamp FD1-00001 · refused: the stamp was refused");
  });
});
