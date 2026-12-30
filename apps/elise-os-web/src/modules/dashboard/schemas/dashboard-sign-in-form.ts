import { z } from "zod";

export const DashboardSignInFormSchema = z.object({
  email: z.email("Enter your email address."),
  password: z.string().min(1, "Enter your password."),
});

export type DashboardSignInForm = z.infer<typeof DashboardSignInFormSchema>;
