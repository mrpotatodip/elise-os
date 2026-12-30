import type { Id, LocalTime, TimeZone } from "@repo/core";

import type { Db } from "./database.ts";
import { tenants, tenantStores } from "./schema/index.ts";
import { withPlatform } from "./with-platform.ts";

export type NewTenant = {
  readonly tenantId: Id<"Tenant">;
  readonly name: string;
  readonly currency: string;
  readonly store: {
    readonly id: Id<"Store">;
    readonly name: string;
    readonly timezone: TimeZone;
    readonly dayCutoff: LocalTime;
  };
};

export function createTenant<Database extends Db>(db: Database, { tenantId, name, currency, store }: NewTenant) {
  return withPlatform(db, async (tx) => {
    await tx.insert(tenants).values({ id: tenantId, name, currency });
    await tx.insert(tenantStores).values({
      tenantId,
      id: store.id,
      name: store.name,
      timezone: store.timezone,
      dayCutoffMinutes: store.dayCutoff,
    });
  });
}
