import { PairedTerminalSchema, type PairedTerminal } from "@repo/contracts";

const DATABASE = "elise-terminal";
const STORE = "device";
const PAIRING = "pairing";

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

async function run<Value>(
  databases: IDBFactory,
  mode: IDBTransactionMode,
  act: (store: IDBObjectStore) => IDBRequest<Value>,
) {
  const database = await open(databases);
  try {
    const transaction = database.transaction(STORE, mode);
    const done = new Promise<void>((resolve, reject) => {
      transaction.addEventListener("complete", () => resolve());
      transaction.addEventListener("abort", () => reject(transaction.error));
    });
    const [value] = await Promise.all([settled(act(transaction.objectStore(STORE))), done]);
    return value;
  } finally {
    database.close();
  }
}

export function deviceStore(databases: IDBFactory) {
  return {
    readPairing: async (): Promise<PairedTerminal | null> => {
      const saved = await run(databases, "readonly", (store) => store.get(PAIRING));
      const pairing = PairedTerminalSchema.safeParse(saved);
      return pairing.success ? pairing.data : null;
    },
    forgetPairing: async () => {
      await run(databases, "readwrite", (store) => store.delete(PAIRING));
    },
    savePairing: async (pairing: PairedTerminal) => {
      await run(databases, "readwrite", (store) => store.put(pairing, PAIRING));
    },
  };
}

export type DeviceStore = ReturnType<typeof deviceStore>;
