import { z } from "zod";

export const DashboardResolveFormSchema = z.object({
  note: z.string().trim().min(1, "Enter a note").max(500, "Use 500 characters or fewer"),
});
