import { and, asc, eq } from "drizzle-orm";

import type { Id } from "@repo/core";

import type { Tx } from "./database.ts";
import {
  posBundleComponents,
  posBundles,
  posCategories,
  posModifierChoices,
  posModifierGroups,
  posProductModifierGroups,
  posProducts,
  posSkus,
  posTaxClasses,
} from "./schema/index.ts";

type NewCategory = Omit<typeof posCategories.$inferInsert, "tenantId" | "archived">;
type NewTaxClass = Omit<typeof posTaxClasses.$inferInsert, "tenantId">;
type NewProduct = Omit<typeof posProducts.$inferInsert, "tenantId" | "archived">;
type NewSku = Omit<typeof posSkus.$inferInsert, "tenantId" | "archived">;
type NewModifierGroup = Omit<typeof posModifierGroups.$inferInsert, "tenantId" | "archived">;
type NewModifierChoice = Omit<typeof posModifierChoices.$inferInsert, "tenantId" | "archived">;
type ProductModifierGroupRow = Omit<typeof posProductModifierGroups.$inferInsert, "tenantId" | "archived">;

const skuColumns = {
  id: posSkus.id,
  productId: posSkus.productId,
  code: posSkus.code,
  variant: posSkus.variant,
  barcode: posSkus.barcode,
  taxClassId: posSkus.taxClassId,
  unitCost: posSkus.unitCost,
  discountable: posSkus.discountable,
  soldAlone: posSkus.soldAlone,
  openPrice: posSkus.openPrice,
  customerRule: posSkus.customerRule,

  archived: posSkus.archived,
};

export async function insertCategory(tx: Tx, tenantId: Id<"Tenant">, category: NewCategory): Promise<void> {
  await tx.insert(posCategories).values({ tenantId, ...category });
}

export async function insertTaxClass(tx: Tx, tenantId: Id<"Tenant">, taxClass: NewTaxClass): Promise<void> {
  await tx.insert(posTaxClasses).values({ tenantId, ...taxClass });
}

export async function insertProduct(tx: Tx, tenantId: Id<"Tenant">, product: NewProduct): Promise<void> {
  await tx.insert(posProducts).values({ tenantId, ...product });
}

export async function insertSku(tx: Tx, tenantId: Id<"Tenant">, sku: NewSku): Promise<void> {
  await tx.insert(posSkus).values({ tenantId, ...sku });
}

type NewBundleComponent = Omit<typeof posBundleComponents.$inferInsert, "tenantId" | "bundleSkuId" | "position">;

export async function insertBundle(
  tx: Tx,
  tenantId: Id<"Tenant">,
  bundle: { skuId: string; allOrNothing: boolean; components: readonly NewBundleComponent[] },
): Promise<void> {
  const { skuId, allOrNothing, components } = bundle;
  await tx.insert(posBundles).values({ tenantId, skuId, allOrNothing });
  await tx
    .insert(posBundleComponents)
    .values(
      components.map((component, index) => ({ tenantId, ...component, bundleSkuId: skuId, position: index + 1 })),
    );
}

export async function findProduct(tx: Tx, tenantId: Id<"Tenant">, productId: string) {
  const [product] = await tx
    .select({ id: posProducts.id, categoryId: posProducts.categoryId, name: posProducts.name })
    .from(posProducts)
    .where(and(eq(posProducts.tenantId, tenantId), eq(posProducts.id, productId)));
  if (product === undefined) return null;
  const skus = await tx
    .select(skuColumns)
    .from(posSkus)
    .where(and(eq(posSkus.tenantId, tenantId), eq(posSkus.productId, productId)))
    .orderBy(asc(posSkus.code));
  const groups = await tx
    .select({ id: posProductModifierGroups.modifierGroupId })
    .from(posProductModifierGroups)
    .where(
      and(
        eq(posProductModifierGroups.tenantId, tenantId),
        eq(posProductModifierGroups.productId, productId),
        eq(posProductModifierGroups.archived, false),
      ),
    )
    .orderBy(asc(posProductModifierGroups.position), asc(posProductModifierGroups.modifierGroupId));
  return { ...product, skus, modifierGroupIds: groups.map((group) => group.id) };
}

export async function insertModifierGroup(
  tx: Tx,
  tenantId: Id<"Tenant">,
  group: NewModifierGroup & { choices: readonly Omit<NewModifierChoice, "modifierGroupId" | "position">[] },
): Promise<void> {
  const { choices, ...header } = group;
  await tx.insert(posModifierGroups).values({ tenantId, ...header });
  await tx
    .insert(posModifierChoices)
    .values(choices.map((choice, index) => ({ tenantId, ...choice, modifierGroupId: group.id, position: index + 1 })));
}

export async function findModifierGroup(tx: Tx, tenantId: Id<"Tenant">, groupId: string) {
  const [group] = await tx
    .select({
      id: posModifierGroups.id,
      name: posModifierGroups.name,
      required: posModifierGroups.required,
      minPicks: posModifierGroups.minPicks,
      maxPicks: posModifierGroups.maxPicks,
    })
    .from(posModifierGroups)
    .where(and(eq(posModifierGroups.tenantId, tenantId), eq(posModifierGroups.id, groupId)));
  if (group === undefined) return null;
  const choices = await tx
    .select({ id: posModifierChoices.id, skuId: posModifierChoices.skuId })
    .from(posModifierChoices)
    .where(
      and(
        eq(posModifierChoices.tenantId, tenantId),
        eq(posModifierChoices.modifierGroupId, groupId),
        eq(posModifierChoices.archived, false),
      ),
    )
    .orderBy(asc(posModifierChoices.position));
  return { ...group, choices };
}

export async function offerModifierGroup(
  tx: Tx,
  tenantId: Id<"Tenant">,
  offer: ProductModifierGroupRow,
): Promise<void> {
  await tx
    .insert(posProductModifierGroups)
    .values({ tenantId, ...offer })
    .onConflictDoUpdate({
      target: [
        posProductModifierGroups.tenantId,
        posProductModifierGroups.productId,
        posProductModifierGroups.modifierGroupId,
      ],
      set: { position: offer.position, archived: false },
    });
}
