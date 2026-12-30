import { and, eq } from "drizzle-orm";

import type { Id } from "@repo/core";

import type { Tx } from "./database.ts";
import { tenantModules } from "./schema/index.ts";

export type ModuleName = (typeof tenantModules.$inferSelect)["module"];

export async function isModuleOn(tx: Tx, tenantId: Id<"Tenant">, module: ModuleName): Promise<boolean> {
  const rows = await tx
    .select({ module: tenantModules.module })
    .from(tenantModules)
    .where(
      and(eq(tenantModules.tenantId, tenantId), eq(tenantModules.module, module), eq(tenantModules.enabled, true)),
    );
  return rows.length > 0;
}
