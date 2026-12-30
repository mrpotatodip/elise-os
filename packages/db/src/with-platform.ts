import { sql } from "drizzle-orm";

import type { Db, TxOf } from "./database.ts";

// -----
// A transaction as elise_platform, which row-level security does not stop
// (tenancy 2.4). Not exported from the package, and each call to it is on the
// reviewed list in role-uses.ts. A connection that is not a member of
// elise_platform, such as elise_app's, is refused.
// -----
export function withPlatform<Database extends Db, Result>(
  db: Database,
  run: (tx: TxOf<Database>) => Promise<Result>,
): Promise<Result> {
  return db.transaction(async (tx: TxOf<Database>) => {
    await tx.execute(sql`set local role elise_platform`);
    return run(tx);
  });
}
