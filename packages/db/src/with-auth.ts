import { sql } from "drizzle-orm";

import type { Id } from "@repo/core";

import type { Db, TxOf } from "./database.ts";

// -----
// A transaction as elise_auth, for what runs before a tenant is known
// (tenancy 2.4). It reads logins and sessions, and of the tenant tables only
// the rows of the login named here. Each call to it is on the reviewed list
// in role-uses.ts.
// -----
export function withAuth<Database extends Db, Result>(
  db: Database,
  loginId: Id<"Login"> | null,
  run: (tx: TxOf<Database>) => Promise<Result>,
): Promise<Result> {
  return db.transaction(async (tx: TxOf<Database>) => {
    await tx.execute(sql`set local role elise_auth`);
    if (loginId !== null) await tx.execute(sql`select set_config('app.login_id', ${loginId}, true)`);
    return run(tx);
  });
}
