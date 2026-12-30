import { z } from "zod";

export const DashboardImportFormSchema = z.object({
  kind: z.enum(["catalogue", "prices"]),
  csv: z.string().min(1, "Pick a CSV file"),
  effectiveFrom: z.string().min(1, "Pick the first day of the new prices"),
});

export type DashboardImportForm = z.infer<typeof DashboardImportFormSchema>;
