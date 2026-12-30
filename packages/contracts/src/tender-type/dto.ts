import { z } from "zod";

export const TenderKindSchema = z.enum(["cash", "card", "e_wallet", "bank", "custom"]);

export const CreateTenderTypeBodySchema = z.strictObject({
  key: z.string().trim().min(1).max(40),
  name: z.string().trim().min(1).max(100),
  kind: TenderKindSchema,
  opensDrawer: z.boolean(),
  needsReference: z.boolean(),
  givesChange: z.boolean(),
  takesTips: z.boolean(),
});

export const TenderTypeSchema = z.object({
  id: z.uuid(),
  key: z.string(),
  name: z.string(),
  kind: TenderKindSchema,
  opensDrawer: z.boolean(),
  needsReference: z.boolean(),
  givesChange: z.boolean(),
  takesTips: z.boolean(),
});

export type TenderKind = z.infer<typeof TenderKindSchema>;
export type CreateTenderTypeBody = z.infer<typeof CreateTenderTypeBodySchema>;
export type TenderType = z.infer<typeof TenderTypeSchema>;
