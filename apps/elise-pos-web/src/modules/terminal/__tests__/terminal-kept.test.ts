import { SyncCommandSchema, type SyncCommand } from "@repo/contracts";
import { cleanup, render, screen } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { createElement } from "react";
import { afterEach, describe, expect, it } from "vitest";

import { terminalApi } from "../api/terminal-api.ts";
import { TerminalMain } from "../components/terminal-main.tsx";
import type { QueueEntry } from "../schemas/terminal-queue.ts";
import { deviceStore } from "../utils/terminal-device-store.ts";
import { syncTerminal } from "../utils/terminal-sync.ts";
import { writeDeviceRecord } from "./device-records.ts";
import { fakeApi, PAIRED } from "./fake-api.ts";
import { fakeLocks } from "./fake-locks.ts";

const uuid = (n: number) => `01900000-0000-7000-8000-${String(n).padStart(12, "0")}`;

const waiting = (command: SyncCommand): QueueEntry => ({
  command,
  label: command.type,
  status: "waiting",
  code: null,
  flags: [],
  inCopy: false,
  seen: false,
});

const signed = (n: number) => ({ commandId: uuid(n), staffId: uuid(1), at: "2026-12-30T01:00:00.000Z" });

const opening = (n: number) =>
  waiting(SyncCommandSchema.parse({ ...signed(n), type: "shift.open", body: { id: uuid(n), openingFloat: 0 } }));

const closing = (n: number) =>
  waiting(
    SyncCommandSchema.parse({
      ...signed(n),
      type: "shift.close",
      shiftId: uuid(n),
      body: { countedCash: 0, reason: "Handover" },
    }),
  );

afterEach(cleanup);

const unreadable = async (queue: readonly QueueEntry[]) => {
  const databases = new IDBFactory();
  const store = deviceStore(databases);
  await store.savePairing(PAIRED);
  await store.updateTill((till) => ({ ...till, queue }));
  await writeDeviceRecord(databases, "pairing", "from another version");
  return { databases, store };
};

describe("an unreadable pairing", () => {
  it("never pairs again over actions that were not sent", async () => {
    const { store } = await unreadable([opening(10)]);
    expect(await store.readPairing()).toBe("unreadable");
    await expect(store.savePairing(PAIRED)).rejects.toThrow("actions that are not sent");
    expect((await store.readTill()).queue).toHaveLength(1);
  });

  it("is forgotten when nothing is waiting to be sent", async () => {
    const { store } = await unreadable([]);
    expect(await store.readPairing()).toBeNull();
  });

  it("shows the actions that are waiting and takes no pairing code", async () => {
    const { databases } = await unreadable([opening(10)]);
    render(createElement(TerminalMain, { send: fakeApi().send, databases, locks: fakeLocks() }));
    expect(await screen.findByRole("heading", { name: "We can’t read this terminal’s pairing" })).toBeTruthy();
    expect(await screen.findByRole("region", { name: "Actions" })).toBeTruthy();
    expect(screen.queryByLabelText("Pairing code")).toBeNull();
  });

  it("does not read an unreadable order counter as a number", async () => {
    const databases = new IDBFactory();
    const store = deviceStore(databases);
    await store.savePairing(PAIRED);
    await writeDeviceRecord(databases, "counter", "seven");
    await expect(store.readTill()).rejects.toBeDefined();
  });
});

describe("the actions the terminal keeps", () => {
  it("never drops a refused action the cashier has not seen", async () => {
    const api = fakeApi();
    api.refusals.set("shift.close", "NO_OPEN_SHIFT");
    const store = deviceStore(new IDBFactory());
    await store.savePairing(PAIRED);
    const later = Array.from({ length: 60 }, (_, index) => opening(100 + index));
    await store.updateTill((till) => ({ ...till, queue: [closing(10), ...later] }));

    await syncTerminal(terminalApi(api.send), store, fakeLocks(), PAIRED);

    const { queue } = await store.readTill();
    expect(queue[0]).toMatchObject({ status: "refused", code: "NO_OPEN_SHIFT" });
    expect(queue).toHaveLength(51);
  });
});
