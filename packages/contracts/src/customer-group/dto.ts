import { z } from "zod";

export const CreateCustomerGroupBodySchema = z.object({
  key: z.string().trim().min(1),
  name: z.string().trim().min(1),
  isDefault: z.boolean().default(false),
});

export const UpdateCustomerGroupBodySchema = z.object({ isDefault: z.literal(true) });
export const CustomerGroupParamSchema = z.object({ groupId: z.uuid() });

export const CustomerGroupSchema = z.object({
  id: z.uuid(),
  key: z.string(),
  name: z.string(),
  isDefault: z.boolean(),
});

export type CreateCustomerGroupBody = z.infer<typeof CreateCustomerGroupBodySchema>;
export type UpdateCustomerGroupBody = z.infer<typeof UpdateCustomerGroupBodySchema>;
export type CustomerGroupParam = z.infer<typeof CustomerGroupParamSchema>;
export type CustomerGroup = z.infer<typeof CustomerGroupSchema>;
