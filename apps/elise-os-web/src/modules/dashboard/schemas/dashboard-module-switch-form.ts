import { z } from "zod";

export const DashboardModuleSwitchOnFormSchema = z.object({
  role: z.string().min(1, "Pick the role that receives the permissions"),
});
