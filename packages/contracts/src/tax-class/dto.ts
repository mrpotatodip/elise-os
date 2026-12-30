import { z } from "zod";

export const TaxClassSchema = z.object({ id: z.uuid(), key: z.string(), name: z.string() });
export const CreateTaxClassBodySchema = z.object({
  key: z.string().trim().min(1),
  name: z.string().trim().min(1),
});

export type TaxClass = z.infer<typeof TaxClassSchema>;
export type CreateTaxClassBody = z.infer<typeof CreateTaxClassBodySchema>;
