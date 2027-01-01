import { PairedTerminalSchema, type PairedTerminal, type TerminalCopy } from "@repo/contracts";
import { z } from "zod";

import type { ModuleRecord, WebModules } from "#/modules/shared";
import { WEB_MODULES } from "#/wiring";

import type { QueueEntry } from "../schemas/terminal-queue.ts";
import { TerminalSessionSchema, type TerminalSessionRecord } from "../schemas/terminal-session.ts";
import { terminalModules, terminalSchemas } from "./terminal-module-set.ts";
import { newPinKey } from "./terminal-pin.ts";

const DATABASE = "elise-terminal";
const STORE = "device";
const PAIRING = "pairing";
const COPY = "copy";
const QUEUE = "queue";
const COUNTER = "counter";
const PIN_KEY = "pin-key";
const WRONG_PINS = "wrong-pins";
const REVOKED = "revoked";
const SESSION = "session";

// -----
// Wrong tries by staff member. Unreadable counts are an error: reading them as
// none would open a lock.
// -----
const WrongPinsSchema = z.record(z.string(), z.int());

const CounterSchema = z.int().nonnegative();

// -----
// What the terminal sells from: its terminal copy, its queue, the last order
// number it used and what each module keeps, by module name. `revoked` is set
// once the server has refused the device credential, and only a new pairing
// clears it.
// -----
export type Till = {
  readonly copy: TerminalCopy | null;
  readonly queue: readonly QueueEntry[];
  readonly counter: number;
  readonly kept: Readonly<Record<string, ModuleRecord>>;
  readonly revoked: boolean;
};

const NO_TILL: Till = { copy: null, queue: [], counter: 0, kept: {}, revoked: false };

const keptBy = (modules: WebModules) =>
  terminalModules(modules).flatMap(([name, { kept }]) => (kept === undefined ? [] : [{ name, ...kept }]));

type Stored = ReturnType<typeof terminalSchemas> & { readonly kept: ReturnType<typeof keptBy> };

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
const readTill = (stored: Stored, store: IDBObjectStore, use: (till: Till) => void) => {
  const copy = store.get(COPY);
  const queue = store.get(QUEUE);
  const counter = store.get(COUNTER);
  const kept = stored.kept.map((module) => ({ ...module, saved: store.get(module.key) }));
  const revoked = store.get(REVOKED);
  revoked.addEventListener("success", () => {
    const parsed = stored.copy.safeParse(copy.result);
    use({
      copy: parsed.success ? parsed.data : null,
      queue: stored.queueEntry.array().parse(queue.result ?? []),
      counter: CounterSchema.parse(counter.result ?? 0),
      kept: Object.fromEntries(
        kept.map(({ name, schema, initial, saved }) => [name, schema.parse(saved.result ?? initial)]),
      ),
      revoked: revoked.result !== undefined,
    });
  });
};

const isWaiting = (entry: QueueEntry) => entry.status === "waiting";

// -----
// An unreadable queue may hold sales, so it counts as unsent.
// -----
const holdsUnsent = ({ queueEntry }: Stored, saved: IDBRequest["result"]) => {
  const queue = queueEntry.array().safeParse(saved ?? []);
  return !queue.success || queue.data.some(isWaiting);
};

export function deviceStore(databases: IDBFactory, modules: WebModules = WEB_MODULES) {
  const stored = { ...terminalSchemas(modules), kept: keptBy(modules) };
  return {
    // -----
    // "unreadable" is a stored pairing this app cannot read while actions wait:
    // pairing again would clear them (ADR 0020).
    // -----
    readPairing: async (): Promise<PairedTerminal | "unreadable" | null> => {
      const saved = await transact(databases, "readonly", (store) => {
        const pairing = store.get(PAIRING);
        const queue = store.get(QUEUE);
        return () => ({ pairing: pairing.result, queue: queue.result });
      });
      if (saved.pairing === undefined) return null;
      const pairing = PairedTerminalSchema.safeParse(saved.pairing);
      if (pairing.success) return pairing.data;
      return holdsUnsent(stored, saved.queue) ? "unreadable" : null;
    },
    // -----
    // Checked in the same transaction as the clear, as in `forgetPairing`.
    // -----
    savePairing: async (pairing: PairedTerminal) => {
      const saved = await transact(databases, "readwrite", (store) => {
        let unsent = false;
        const queue = store.get(QUEUE);
        queue.addEventListener("success", () => {
          unsent = holdsUnsent(stored, queue.result);
          if (unsent) return;
          store.clear();
          store.put(pairing, PAIRING);
        });
        return () => !unsent;
      });
      if (!saved) throw new UnsentActions();
    },
    // -----
    // Checked in the same transaction as the delete, so an action queued by
    // another tab is never thrown away.
    // -----
    forgetPairing: async () => {
      const forgotten = await transact(databases, "readwrite", (store) => {
        let unsent = false;
        readTill(stored, store, (till) => {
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
    // -----
    // An unreadable session asks for the staff PIN.
    // -----
    readSession: async (): Promise<TerminalSessionRecord | null> => {
      const saved = await transact(databases, "readonly", (store) => {
        const request = store.get(SESSION);
        return () => request.result;
      });
      return TerminalSessionSchema.safeParse(saved).data ?? null;
    },
    saveSession: async (session: TerminalSessionRecord) => {
      await transact(databases, "readwrite", (store) => {
        store.put(session, SESSION);
        return () => null;
      });
    },
    // -----
    // Only the staff member whose session is stored keeps it going: another tab
    // may have signed someone else in since.
    // -----
    touchSession: async (staffId: string, activeAt: number) => {
      await transact(databases, "readwrite", (store) => {
        const request = store.get(SESSION);
        request.addEventListener("success", () => {
          const session = TerminalSessionSchema.safeParse(request.result).data;
          if (session?.staffId === staffId) store.put({ ...session, activeAt }, SESSION);
        });
        return () => null;
      });
    },
    clearSession: async () => {
      await transact(databases, "readwrite", (store) => {
        store.delete(SESSION);
        return () => null;
      });
    },
    // -----
    // A session whose staff member a new terminal copy no longer holds is
    // over, even if they are back in a later one.
    // -----
    keepSessionOf: async (staffIds: readonly string[]) => {
      await transact(databases, "readwrite", (store) => {
        const request = store.get(SESSION);
        request.addEventListener("success", () => {
          const session = TerminalSessionSchema.safeParse(request.result).data;
          if (session !== undefined && !staffIds.includes(session.staffId)) store.delete(SESSION);
        });
        return () => null;
      });
    },
    markRevoked: async () => {
      await transact(databases, "readwrite", (store) => {
        store.put(true, REVOKED);
        return () => null;
      });
    },
    readTill: () =>
      transact(databases, "readonly", (store) => {
        let found = NO_TILL;
        readTill(stored, store, (till) => {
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
      let next = NO_TILL;
      const written = transact(databases, "readwrite", (store) => {
        readTill(stored, store, (till) => {
          try {
            next = change(till);
            if (next.copy !== null) store.put(next.copy, COPY);
            store.put(next.queue, QUEUE);
            store.put(next.counter, COUNTER);
            for (const { name, key, initial } of stored.kept) store.put(next.kept[name] ?? initial, key);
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
