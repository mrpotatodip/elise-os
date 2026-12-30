import { z } from "zod";

export const QuickAddCustomerBodySchema = z.object({
  commandId: z.uuidv7(),
  partyId: z.uuidv7(),
  name: z.string().trim().min(1),
});

export const QuickAddedCustomerSchema = z.object({ id: z.uuid(), name: z.string() });

export type QuickAddCustomerBody = z.infer<typeof QuickAddCustomerBodySchema>;
export type QuickAddedCustomer = z.infer<typeof QuickAddedCustomerSchema>;
