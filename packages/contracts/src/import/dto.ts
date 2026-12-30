import { z } from "zod";

export const CreateImportBodySchema = z.object({
  kind: z.enum(["catalogue", "prices"]),
  mode: z.enum(["preview", "apply"]),
  effectiveFrom: z.iso.date(),
  csv: z.string().max(500_000),
});
export const ImportRowSchema = z.object({
  line: z.number().int(),
  key: z.string(),
  outcome: z.enum(["created", "changed", "unchanged", "refused"]),
  notes: z.array(z.string()),
});
export const ImportResultSchema = z.object({ applied: z.boolean(), rows: z.array(ImportRowSchema) });

export type CreateImportBody = z.infer<typeof CreateImportBodySchema>;
export type ImportRow = z.infer<typeof ImportRowSchema>;
export type ImportResult = z.infer<typeof ImportResultSchema>;
