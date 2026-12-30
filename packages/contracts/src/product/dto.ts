import { z } from "zod";

import { SkuSchema } from "../sku/index.ts";

export const ProductParamSchema = z.object({ productId: z.uuid() });
export const ProductSchema = z.object({
  id: z.uuid(),
  categoryId: z.uuid(),
  name: z.string(),
  archived: z.boolean().optional(),
  skus: z.array(SkuSchema),
  modifierGroupIds: z.array(z.uuid()),
});
export const ProductListItemSchema = ProductSchema.omit({ modifierGroupIds: true }).extend({
  skus: z.array(SkuSchema.extend({ noStandardPrice: z.boolean() })),
});
export const ProductQuerySchema = z.object({
  q: z.string().trim().optional(),
  categoryId: z.uuid().optional(),
  archived: z.enum(["true", "false"]).default("false"),
});
export const UpdateProductBodySchema = z
  .strictObject({
    name: z.string().trim().min(1).optional(),
    categoryId: z.uuid().optional(),
    archived: z.boolean().optional(),
  })
  .refine((body) => Object.keys(body).length > 0, "Name one thing to change");
export const CreateProductBodySchema = z.object({ categoryId: z.uuid(), name: z.string().trim().min(1) });

export type ProductParam = z.infer<typeof ProductParamSchema>;
export type Product = z.infer<typeof ProductSchema>;
export type CreateProductBody = z.infer<typeof CreateProductBodySchema>;
export type ProductListItem = z.infer<typeof ProductListItemSchema>;
export type ProductQuery = z.infer<typeof ProductQuerySchema>;
export type UpdateProductBody = z.infer<typeof UpdateProductBodySchema>;
