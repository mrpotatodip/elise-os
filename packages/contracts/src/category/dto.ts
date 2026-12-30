import { z } from "zod";

export const CategorySchema = z.object({ id: z.uuid(), name: z.string() });
export const CreateCategoryBodySchema = z.object({ name: z.string().trim().min(1) });

export type Category = z.infer<typeof CategorySchema>;
export type CreateCategoryBody = z.infer<typeof CreateCategoryBodySchema>;
