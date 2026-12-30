import { z } from "zod";

export const CustomerRuleSchema = z.enum(["none", "any", "person"]);
export const SkuSchema = z.object({
  id: z.uuid(),
  productId: z.uuid(),
  code: z.string(),
  variant: z.string(),
  barcode: z.string().nullable(),
  taxClassId: z.uuid(),
  unitCost: z.number().nullable(),
  discountable: z.boolean(),
  soldAlone: z.boolean(),
  openPrice: z.boolean(),
  customerRule: CustomerRuleSchema,
  archived: z.boolean(),
});
export const CreateSkuBodySchema = z.object({
  code: z.string().trim().min(1),
  variant: z.string().trim().default(""),
  barcode: z.string().trim().min(1).nullable().default(null),
  taxClassId: z.uuid(),
  unitCost: z.number().int().nonnegative().nullable().default(null),
  discountable: z.boolean().default(true),
  soldAlone: z.boolean().default(true),
  openPrice: z.boolean().default(false),
  customerRule: CustomerRuleSchema.default("none"),
});

export const UpdateSkuBodySchema = z
  .strictObject({
    variant: z.string().trim().optional(),
    barcode: z.string().trim().min(1).nullable().optional(),
    taxClassId: z.uuid().optional(),
    discountable: z.boolean().optional(),
    soldAlone: z.boolean().optional(),
    openPrice: z.boolean().optional(),
    archived: z.boolean().optional(),
  })
  .refine((body) => Object.keys(body).length > 0, "Name one thing to change");

export type UpdateSkuBody = z.infer<typeof UpdateSkuBodySchema>;
export type CustomerRule = z.infer<typeof CustomerRuleSchema>;
export type Sku = z.infer<typeof SkuSchema>;
export type CreateSkuBody = z.infer<typeof CreateSkuBodySchema>;
