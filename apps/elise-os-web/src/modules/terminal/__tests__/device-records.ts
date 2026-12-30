// -----
// Every value the terminal has stored on the device, read as anyone with the
// browser's storage tools would.
// -----
const settled = <Value>(request: IDBRequest<Value>) =>
  new Promise<Value>((resolve, reject) => {
    request.addEventListener("success", () => resolve(request.result));
    request.addEventListener("error", () => reject(request.error));
  });

export async function deviceRecords(databases: IDBFactory): Promise<unknown[]> {
  const database = await settled(databases.open("elise-terminal"));
  const values = await settled(database.transaction("device", "readonly").objectStore("device").getAll());
  database.close();
  return values;
}
