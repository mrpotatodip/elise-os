import { PairedTerminalSchema, TerminalCopySchema, type PairedTerminal, type TerminalCopy } from "@repo/contracts";
import { z } from "zod";

import { QueueEntrySchema, type QueueEntry } from "../schemas/terminal-queue.ts";
import { newPinKey } from "./terminal-pin.ts";

const DATABASE = "elise-terminal";
const STORE = "device";
const PAIRING = "pairing";
const COPY = "copy";
const QUEUE = "queue";
const COUNTER = "counter";
const PIN_KEY = "pin-key";
const WRONG_PINS = "wrong-pins";

// -----
// Wrong tries by staff member. Unreadable counts are an error: reading them as
// none would open a lock.
// -----
const WrongPinsSchema = z.record(z.string(), z.int());

// -----
// What the terminal sells from: its terminal copy, its queue and the last order
// number it used.
// -----
export type Till = {
  readonly copy: TerminalCopy | null;
  readonly queue: readonly QueueEntry[];
  readonly counter: number;
};

export class UnsentActions extends Error {
  constructor() {
    super("This terminal has actions that are not sent yet");
    this.name = "UnsentActions";
  }
}

const settled = <Value>(request: IDBRequest<Value>) =>
  new Promise<Value>((resolve, reject) => {
    request.addEventListener("success", () => resolve(request.result));
    request.addEventListener("error", () => reject(request.error));
  });

const open = (databases: IDBFactory) => {
  const request = databases.open(DATABASE, 1);
  request.addEventListener("upgradeneeded", () => request.result.createObjectStore(STORE));
  return settled(request);
};

// -----
// One transaction. `act` makes its requests and may make more from their
// success events; what it returns is read once all of them are committed.
// -----
async function transact<Value>(
  databases: IDBFactory,
  mode: IDBTransactionMode,
  act: (store: IDBObjectStore) => () => Value,
) {
  const database = await open(databases);
  try {
    const transaction = database.transaction(STORE, mode);
    const done = new Promise<void>((resolve, reject) => {
      transaction.addEventListener("complete", () => resolve());
      transaction.addEventListener("abort", () => reject(transaction.error));
    });
    const result = act(transaction.objectStore(STORE));
    await done;
    return result();
  } finally {
    database.close();
  }
}

// -----
// An unreadable terminal copy is downloaded again. An unreadable queue is an
// error: reading it as empty would throw sales away.
// -----
const readTill = (store: IDBObjectStore, use: (till: Till) => void) => {
  const copy = store.get(COPY);
  const queue = store.get(QUEUE);
  const counter = store.get(COUNTER);
  counter.addEventListener("success", () => {
    const parsed = TerminalCopySchema.safeParse(copy.result);
    use({
      copy: parsed.success ? parsed.data : null,
      queue: QueueEntrySchema.array().parse(queue.result ?? []),
      counter: Number(counter.result ?? 0),
    });
  });
};

const isWaiting = (entry: QueueEntry) => entry.status === "waiting";

export function deviceStore(databases: IDBFactory) {
  return {
    readPairing: async (): Promise<PairedTerminal | null> => {
      const saved = await transact(databases, "readonly", (store) => {
        const request = store.get(PAIRING);
        return () => request.result;
      });
      const pairing = PairedTerminalSchema.safeParse(saved);
      return pairing.success ? pairing.data : null;
    },
    savePairing: async (pairing: PairedTerminal) => {
      await transact(databases, "readwrite", (store) => {
        store.clear();
        store.put(pairing, PAIRING);
        return () => null;
      });
    },
    // -----
    // Checked in the same transaction as the delete, so an action queued by
    // another tab is never thrown away.
    // -----
    forgetPairing: async () => {
      const forgotten = await transact(databases, "readwrite", (store) => {
        let unsent = false;
        readTill(store, (till) => {
          unsent = till.queue.some(isWaiting);
          if (!unsent) store.clear();
        });
        return () => !unsent;
      });
      if (!forgotten) throw new UnsentActions();
    },
    // -----
    // The key that seals the PIN verifiers, made once per pairing. It is made
    // before the transaction, which cannot wait for it, and the one already
    // stored wins.
    // -----
    pinKey: async () => {
      const made = await newPinKey();
      return transact(databases, "readwrite", (store) => {
        const saved = store.get(PIN_KEY);
        saved.addEventListener("success", () => {
          if (saved.result === undefined) store.put(made, PIN_KEY);
        });
        // SAFETY: only this function writes under PIN_KEY, always a key from newPinKey.
        return () => (saved.result ?? made) as CryptoKey;
      });
    },
    wrongPins: async (staffId: string) => {
      const saved = await transact(databases, "readonly", (store) => {
        const request = store.get(WRONG_PINS);
        return () => request.result;
      });
      return WrongPinsSchema.parse(saved ?? {})[staffId] ?? 0;
    },
    // -----
    // Read and written in one transaction, so two tabs never lose a try.
    // -----
    setWrongPins: async (staffId: string, count: (tries: number) => number) => {
      let tries = 0;
      await transact(databases, "readwrite", (store) => {
        const request = store.get(WRONG_PINS);
        request.addEventListener("success", () => {
          const all = WrongPinsSchema.parse(request.result ?? {});
          tries = count(all[staffId] ?? 0);
          store.put({ ...all, [staffId]: tries }, WRONG_PINS);
        });
        return () => null;
      });
      return tries;
    },
    readTill: () =>
      transact(databases, "readonly", (store) => {
        let found: Till = { copy: null, queue: [], counter: 0 };
        readTill(store, (till) => {
          found = till;
        });
        return () => found;
      }),
    // -----
    // Read and write in one transaction, so two tabs never lose each other's
    // change. A `change` that throws writes nothing.
    // -----
    updateTill: async (change: (till: Till) => Till) => {
      let refusal: Error | null = null;
      let next: Till = { copy: null, queue: [], counter: 0 };
      const written = transact(databases, "readwrite", (store) => {
        readTill(store, (till) => {
          try {
            next = change(till);
            if (next.copy !== null) store.put(next.copy, COPY);
            store.put(next.queue, QUEUE);
            store.put(next.counter, COUNTER);
          } catch (error) {
            refusal = error instanceof Error ? error : new Error(String(error));
            store.transaction.abort();
          }
        });
        return () => next;
      });
      return written.catch((error: Error) => {
        throw refusal ?? error;
      });
    },
  };
}

export type DeviceStore = ReturnType<typeof deviceStore>;
