import { z } from "zod";

const name = () => z.string().trim().min(1).max(200);
const number = () => z.string().trim().min(1).max(16);

export const CaddieStatusSchema = z.enum(["active", "ended"]);

export const CreateCaddieBodySchema = z.strictObject({ name: name(), number: number() });

export const UpdateCaddieBodySchema = z
  .strictObject({ name: name(), number: number(), status: CaddieStatusSchema })
  .partial()
  .refine((body) => Object.keys(body).length > 0, "Nothing to change");

export const CaddieParamSchema = z.object({ caddieId: z.uuid() });

export const CaddieSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  number: z.string(),
  status: CaddieStatusSchema,
});
export const CaddieListSchema = z.array(CaddieSchema);

export const SetCaddieBodySchema = z.strictObject({ caddieId: z.uuidv7() });

export type CaddieStatus = z.infer<typeof CaddieStatusSchema>;
export type CreateCaddieBody = z.infer<typeof CreateCaddieBodySchema>;
export type UpdateCaddieBody = z.infer<typeof UpdateCaddieBodySchema>;
export type CaddieParam = z.infer<typeof CaddieParamSchema>;
export type Caddie = z.infer<typeof CaddieSchema>;
export type CaddieList = z.infer<typeof CaddieListSchema>;
export type SetCaddieBody = z.infer<typeof SetCaddieBodySchema>;
