import type { PairedTerminal, SyncResult } from "@repo/contracts";

import type { TerminalApi } from "../api/terminal-api.ts";
import type { QueueEntry } from "../schemas/terminal-queue.ts";
import type { DeviceStore } from "./terminal-device-store.ts";
import type { Locks } from "./terminal-locks.ts";
import { sealVerifiers } from "./terminal-pin.ts";
import { heedRevocation } from "./terminal-revocation.ts";

const BATCH = 200;
const SETTLED_KEPT = 50;

const waiting = (entry: QueueEntry) => entry.status === "waiting";

export const sendLock = (terminalId: string) => `elise-send:${terminalId}`;
export const copyLock = (terminalId: string) => `elise-copy:${terminalId}`;

const answered = (queue: readonly QueueEntry[], results: readonly SyncResult[]) => {
  const byId = new Map(results.map((result) => [result.commandId, result]));
  return queue.map((entry) => {
    const result = byId.get(entry.command.commandId);
    if (result === undefined) return entry;
    const { outcome: status, code, flags } = result;
    return { ...entry, status, code, flags };
  });
};

const unseenRefusal = (entry: QueueEntry) => entry.status === "refused" && !entry.seen;

// -----
// Every answered action is in the copy just downloaded. Only the latest are
// kept for the screen, and every refusal nobody has seen yet.
// -----
const held = (queue: readonly QueueEntry[]) =>
  queue
    .filter((entry, index) => index >= queue.length - SETTLED_KEPT || unseenRefusal(entry))
    .map((entry) => ({ ...entry, inCopy: true }));

// -----
// Sends the queue in order, then downloads a new terminal copy: an older queued
// line would be refused after it (ADR 0019). One tab at a time does this. The
// copy can take long to arrive, so selling goes on while it does. The copy lock
// then keeps an action from being queued between the last look at the queue and
// the save. If one was queued meanwhile, it is sent and the copy fetched again.
// -----
export function syncTerminal(api: TerminalApi, store: DeviceStore, locks: Locks, pairing: PairedTerminal) {
  const { credential, terminal } = pairing;

  const sendNext = async () => {
    const { copy, queue } = await store.readTill();
    const commands = queue
      .filter(waiting)
      .slice(0, BATCH)
      .map((entry) => entry.command);
    if (commands.length === 0) return false;
    const results = await api.sync(credential, { heldPriceVersion: copy?.prices.version, commands });
    await store.updateTill((till) => ({ ...till, queue: answered(till.queue, results) }));
    return true;
  };

  const download = async () => {
    const copy = await sealVerifiers(await api.copy(credential), await store.pinKey());
    return locks.request(copyLock(terminal.id), async () => {
      if ((await store.readTill()).queue.some(waiting)) return false;
      await store.updateTill((till) => ({ ...till, copy, queue: held(till.queue) }));
      await store.keepSessionOf(copy.staff.map((member) => member.id));
      return true;
    });
  };

  return locks.request(sendLock(terminal.id), () =>
    heedRevocation(store, async () => {
      do {
        while (await sendNext());
      } while (!(await download()));
    }),
  );
}
