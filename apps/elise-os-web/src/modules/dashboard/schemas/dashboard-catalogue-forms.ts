import { z } from "zod";

import { BundlePricingSchema, CustomerRuleSchema } from "@repo/contracts";

import { parseAmount } from "#/lib/money";

export const DashboardCategoryFormSchema = z.object({ name: z.string().trim().min(1, "Enter a name") });

export const DashboardTaxClassFormSchema = z.object({
  key: z.string(),
  name: z.string().trim().min(1, "Enter a name"),
});

export const DashboardProductFormSchema = z.object({
  name: z.string().trim().min(1, "Enter a name"),
  categoryId: z.string().min(1, "Pick a category"),
});

export const DashboardSkuFormSchema = z.object({
  code: z.string().trim().min(1, "Enter a code"),
  variant: z.string(),
  barcode: z.string(),
  taxClassId: z.string().min(1, "Pick a tax class"),
  discountable: z.boolean(),
  soldAlone: z.boolean(),
  openPrice: z.boolean(),
  customerRule: CustomerRuleSchema,
  // -----
  // The Standard list's price of a new SKU, if it is typed here.
  // -----
  price: z
    .string()
    .refine((text) => text.trim() === "" || parseAmount(text) !== null, "Enter an amount such as 150.00"),
});

const count = (min: number, message: string) =>
  z
    .string()
    .regex(/^\d{1,9}$/u, message)
    .refine((text) => Number(text) >= min, message);

export const DashboardModifierGroupFormSchema = z
  .object({
    name: z.string().trim().min(1, "Enter a name"),
    required: z.boolean(),
    minPicks: count(0, "Enter a whole number"),
    maxPicks: count(1, "Enter 1 or more"),
    choices: z.array(z.object({ skuId: z.string().min(1, "Pick a SKU") })).min(1),
  })
  .refine((group) => Number(group.minPicks) <= Number(group.maxPicks), {
    path: ["minPicks"],
    message: "The fewest picks cannot be above the most",
  })
  .refine((group) => !group.required || Number(group.minPicks) >= 1, {
    path: ["minPicks"],
    message: "A required group needs at least 1 pick",
  });

export const DashboardBundleFormSchema = z.object({
  allOrNothing: z.boolean(),
  components: z
    .array(
      z.object({
        skuId: z.string().min(1, "Pick a SKU"),
        quantity: count(1, "Enter 1 or more"),
        pricing: BundlePricingSchema,
      }),
    )
    .min(1),
});

export type DashboardModifierGroupForm = z.infer<typeof DashboardModifierGroupFormSchema>;
export type DashboardBundleForm = z.infer<typeof DashboardBundleFormSchema>;
export type DashboardProductForm = z.infer<typeof DashboardProductFormSchema>;
export type DashboardSkuForm = z.infer<typeof DashboardSkuFormSchema>;
