import { z } from "zod";

const MomentSchema = z.iso.datetime({ offset: true });

export const QuoteQuerySchema = z.object({
  skuId: z.uuidv7(),
  storeId: z.uuidv7(),
  soldAt: MomentSchema,
  serviceTime: MomentSchema.optional(),
  customerGroupId: z.uuidv7().optional(),
  channelId: z.uuidv7().optional(),
});
export const QuoteSchema = z.object({
  skuId: z.uuid(),
  unitPrice: z.int(),
  priceRowId: z.uuid(),
  priceListId: z.uuid(),
  standardPrice: z.int(),
  standardRowId: z.uuid(),
  priceDataVersion: z.int(),
});

export type QuoteQuery = z.infer<typeof QuoteQuerySchema>;
export type Quote = z.infer<typeof QuoteSchema>;
