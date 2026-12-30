import { z } from "zod";

import { SkuSchema } from "../sku/index.ts";

export const ProductParamSchema = z.object({ productId: z.uuid() });
export const ProductSchema = z.object({
  id: z.uuid(),
  categoryId: z.uuid(),
  name: z.string(),
  skus: z.array(SkuSchema),
  modifierGroupIds: z.array(z.uuid()),
});
export const CreateProductBodySchema = z.object({ categoryId: z.uuid(), name: z.string().trim().min(1) });

export type ProductParam = z.infer<typeof ProductParamSchema>;
export type Product = z.infer<typeof ProductSchema>;
export type CreateProductBody = z.infer<typeof CreateProductBodySchema>;
