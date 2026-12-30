import { eq } from "drizzle-orm";

import type { Id } from "@repo/core";

import type { Tx } from "./database.ts";
import { posCategories, posProducts, posSkus, posTaxClasses } from "./schema/index.ts";

// -----
// Everything an import file is matched against, archived records too: a SKU code
// and a category name stay taken.
// -----
export async function loadImportCatalogue(tx: Tx, tenantId: Id<"Tenant">) {
  const categories = await tx
    .select({ id: posCategories.id, name: posCategories.name })
    .from(posCategories)
    .where(eq(posCategories.tenantId, tenantId));
  const taxClasses = await tx
    .select({ id: posTaxClasses.id, key: posTaxClasses.key })
    .from(posTaxClasses)
    .where(eq(posTaxClasses.tenantId, tenantId));
  const products = await tx.select().from(posProducts).where(eq(posProducts.tenantId, tenantId));
  const skus = await tx.select().from(posSkus).where(eq(posSkus.tenantId, tenantId));
  return { categories, taxClasses, products, skus };
}
