// -----
// Every value the terminal has stored on the device, read as anyone with the
// browser's storage tools would.
// -----
const settled = <Value>(request: IDBRequest<Value>) =>
  new Promise<Value>((resolve, reject) => {
    request.addEventListener("success", () => resolve(request.result));
    request.addEventListener("error", () => reject(request.error));
  });

// -----
// Writes a value the app would not, such as one left by another version of it.
// -----
export async function writeDeviceRecord(
  databases: IDBFactory,
  key: string,
  value: Parameters<IDBObjectStore["put"]>[0],
) {
  const database = await settled(databases.open("elise-terminal"));
  await settled(database.transaction("device", "readwrite").objectStore("device").put(value, key));
  database.close();
}

export async function deviceRecords(databases: IDBFactory): Promise<unknown[]> {
  const database = await settled(databases.open("elise-terminal"));
  const values = await settled(database.transaction("device", "readonly").objectStore("device").getAll());
  database.close();
  return values;
}
