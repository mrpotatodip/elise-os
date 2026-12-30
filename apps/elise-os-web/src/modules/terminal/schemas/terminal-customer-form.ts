import { z } from "zod";

export const CustomerFormSchema = z.object({ name: z.string().trim().min(1, "Enter a name") });

export type CustomerForm = z.infer<typeof CustomerFormSchema>;
