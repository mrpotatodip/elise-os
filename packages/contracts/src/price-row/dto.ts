import { z } from "zod";

export const PriceRowSchema = z.object({
  id: z.uuid(),
  priceListId: z.uuid(),
  skuId: z.uuid(),
  price: z.int(),
  effectiveFrom: z.iso.date(),
  customerGroupId: z.uuid().nullable(),
  channelId: z.uuid().nullable(),
});
export const PriceRowListItemSchema = PriceRowSchema.extend({
  skuCode: z.string(),
  variant: z.string(),
  productName: z.string(),
  status: z.enum(["current", "scheduled", "past"]),
});
export const CreatePriceRowBodySchema = z.object({
  skuId: z.uuidv7(),
  price: z.int().nonnegative(),
  effectiveFrom: z.iso.date(),
  customerGroupId: z.uuidv7().nullable().default(null),
  channelId: z.uuidv7().nullable().default(null),
});

export type PriceRow = z.infer<typeof PriceRowSchema>;
export type PriceRowListItem = z.infer<typeof PriceRowListItemSchema>;
export type CreatePriceRowBody = z.infer<typeof CreatePriceRowBodySchema>;
