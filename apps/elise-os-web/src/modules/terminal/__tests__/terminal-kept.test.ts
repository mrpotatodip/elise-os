import { SyncCommandSchema, type SyncCommand } from "@repo/contracts";
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it } from "vitest";

import { terminalApi } from "../api/terminal-api.ts";
import type { QueueEntry } from "../schemas/terminal-queue.ts";
import { deviceStore } from "../utils/terminal-device-store.ts";
import { syncTerminal } from "../utils/terminal-sync.ts";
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
