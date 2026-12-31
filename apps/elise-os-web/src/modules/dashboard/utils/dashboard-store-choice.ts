import { z } from "zod";

const DATABASE = "elise-dashboard";
const STORE = "picked-store";

const PickedSchema = z.uuid();

const settled = <Value>(request: IDBRequest<Value>) =>
  new Promise<Value>((resolve, reject) => {
    request.addEventListener("success", () => resolve(request.result));
    request.addEventListener("error", () => reject(request.error));
  });

const open = () => {
  const request = indexedDB.open(DATABASE, 1);
  request.addEventListener("upgradeneeded", () => request.result.createObjectStore(STORE));
  return settled(request);
};

// -----
// The pick is a convenience: a browser that keeps nothing shows the first store.
// -----
export const readPickedStore = async (tenantId: string) => {
  try {
    const database = await open();
    const stored = await settled(database.transaction(STORE).objectStore(STORE).get(tenantId));
    database.close();
    return PickedSchema.safeParse(stored).data ?? null;
  } catch {
    return null;
  }
};

export const writePickedStore = async (tenantId: string, storeId: string) => {
  try {
    const database = await open();
    await settled(database.transaction(STORE, "readwrite").objectStore(STORE).put(storeId, tenantId));
    database.close();
  } catch {
    return;
  }
};
