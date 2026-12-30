import { z } from "zod";

export const BundlePricingSchema = z.enum(["fixed", "share"]);

const BundleComponentSchema = z.strictObject({
  skuId: z.uuidv7(),
  quantity: z.int32().positive(),
  pricing: BundlePricingSchema,
});

export const SkuParamSchema = z.object({ skuId: z.uuid() });
export const CreateBundleBodySchema = z.strictObject({
  allOrNothing: z.boolean().default(false),
  components: z.array(BundleComponentSchema).min(1).max(50),
});
export const BundleSchema = z.object({
  skuId: z.uuid(),
  allOrNothing: z.boolean(),
  components: z.array(BundleComponentSchema),
});

export type CreateBundleBody = z.infer<typeof CreateBundleBodySchema>;
export type Bundle = z.infer<typeof BundleSchema>;
export type BundlePricing = z.infer<typeof BundlePricingSchema>;
export type SkuParam = z.infer<typeof SkuParamSchema>;
