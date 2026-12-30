import { z } from "zod";

import { CustomerRuleSchema } from "@repo/contracts";

export const DashboardCategoryFormSchema = z.object({ name: z.string().trim().min(1, "Enter a name") });

export const DashboardTaxClassFormSchema = z.object({
  key: z.string().trim().min(1, "Enter a key"),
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
});

export type DashboardProductForm = z.infer<typeof DashboardProductFormSchema>;
export type DashboardSkuForm = z.infer<typeof DashboardSkuFormSchema>;
