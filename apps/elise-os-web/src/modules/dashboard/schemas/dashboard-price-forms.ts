import { z } from "zod";

import { PriceDaySchema } from "@repo/contracts";

import { parseAmount } from "#/lib/money";

// -----
// The standard list shows its name only, so nothing else of it is checked.
// -----
export const DashboardStandardListFormSchema = z.object({
  name: z.string().trim().min(1, "Enter a name"),
  priority: z.string(),
  active: z.boolean(),
  validFrom: z.string(),
  validTo: z.string(),
  days: z.array(PriceDaySchema),
  windowStart: z.string(),
  windowEnd: z.string(),
  storeIds: z.array(z.string()),
});

export const DashboardPriceListFormSchema = DashboardStandardListFormSchema.extend({
  priority: z.string().regex(/^[1-9]\d{0,8}$/u, "Enter a whole number of 1 or more"),
  days: z.array(PriceDaySchema).min(1, "Pick at least one day"),
})
  .refine((list) => list.validFrom === "" || list.validTo === "" || list.validFrom <= list.validTo, {
    path: ["validTo"],
    message: "A list cannot end before it starts",
  })
  .refine((list) => (list.windowStart === "") === (list.windowEnd === ""), {
    path: ["windowEnd"],
    message: "Give both times or neither",
  })
  .refine((list) => list.windowStart === "" || list.windowStart !== list.windowEnd, {
    path: ["windowEnd"],
    message: "A window cannot end when it starts",
  });

export const DashboardPriceRowFormSchema = z.object({
  skuId: z.string().min(1, "Pick a SKU"),
  price: z.string().refine((text) => parseAmount(text) !== null, "Enter an amount such as 150.00"),
  effectiveFrom: z.string().min(1, "Pick the first day"),
  customerGroupId: z.string(),
  channelId: z.string(),
});

export const DashboardChannelFormSchema = z.object({
  name: z.string().trim().min(1, "Enter a name"),
  key: z.string().trim().min(1, "Enter a key"),
});

export const DashboardPriceCheckFormSchema = z.object({
  skuId: z.string().min(1, "Pick a SKU"),
  storeId: z.string().min(1, "Pick a store"),
  soldAt: z.string().min(1, "Pick a date and time"),
  customerGroupId: z.string(),
  channelId: z.string(),
});

export type DashboardPriceListForm = z.infer<typeof DashboardPriceListFormSchema>;
export type DashboardPriceRowForm = z.infer<typeof DashboardPriceRowFormSchema>;
export type DashboardPriceCheckForm = z.infer<typeof DashboardPriceCheckFormSchema>;
