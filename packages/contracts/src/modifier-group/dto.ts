import { z } from "zod";

export const ModifierGroupParamSchema = z.object({ groupId: z.uuid() });
export const ModifierGroupSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  required: z.boolean(),
  minPicks: z.number(),
  maxPicks: z.number(),
  choices: z.array(z.object({ id: z.uuid(), skuId: z.uuid() })),
});
export const CreateModifierGroupBodySchema = z
  .object({
    name: z.string().trim().min(1),
    required: z.boolean().default(false),
    minPicks: z.number().int().min(0).default(0),
    maxPicks: z.number().int().min(1).default(1),
    choices: z.array(z.object({ skuId: z.uuid() })).min(1),
  })
  .refine((group) => group.minPicks <= group.maxPicks, {
    path: ["minPicks"],
    message: "The minimum cannot be above the maximum",
  })
  .refine((group) => !group.required || group.minPicks >= 1, {
    path: ["minPicks"],
    message: "A required group needs a minimum of at least 1",
  });
export const ProductModifierGroupParamSchema = z.object({ productId: z.uuid(), groupId: z.uuid() });
export const OfferModifierGroupBodySchema = z.object({ position: z.number().int().min(1).default(1) });
export const ProductModifierGroupSchema = z.object({
  productId: z.uuid(),
  modifierGroupId: z.uuid(),
  position: z.number(),
});

export type ModifierGroupParam = z.infer<typeof ModifierGroupParamSchema>;
export type ModifierGroup = z.infer<typeof ModifierGroupSchema>;
export type CreateModifierGroupBody = z.infer<typeof CreateModifierGroupBodySchema>;
export type ProductModifierGroupParam = z.infer<typeof ProductModifierGroupParamSchema>;
export type OfferModifierGroupBody = z.infer<typeof OfferModifierGroupBodySchema>;
export type ProductModifierGroup = z.infer<typeof ProductModifierGroupSchema>;
