import { sql } from "drizzle-orm";

import type { Id } from "@repo/core";

import type { Db, Tx, TxOf } from "./database.ts";

export type TenantScope = {
  readonly tenantId: Id<"Tenant">;
  readonly storeIds: readonly Id<"Store">[] | null;
  readonly staffId: Id<"Staff"> | null;
  readonly terminalId: Id<"Terminal"> | null;
};

const setLocal = (tx: Tx, name: string, value: string) => tx.execute(sql`select set_config(${name}, ${value}, true)`);

// -----
// The one way into a tenant's data (tenancy 2.1). Every setting lasts only
// until this transaction ends, so a pooled connection never carries one
// tenant's setting into the next request.
// -----
export function withTenant<Database extends Db, Result>(
  db: Database,
  scope: TenantScope,
  run: (tx: TxOf<Database>) => Promise<Result>,
): Promise<Result> {
  return db.transaction(async (tx: TxOf<Database>) => {
    await setLocal(tx, "app.tenant_id", scope.tenantId);
    if (scope.storeIds !== null) await setLocal(tx, "app.store_ids", `{${scope.storeIds.join(",")}}`);
    if (scope.staffId !== null) await setLocal(tx, "app.staff_id", scope.staffId);
    if (scope.terminalId !== null) await setLocal(tx, "app.terminal_id", scope.terminalId);
    return run(tx);
  });
}
