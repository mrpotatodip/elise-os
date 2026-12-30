import { z } from "zod";

const email = z.email();
const phone = z.e164();

export const DashboardInviteFormSchema = z.object({
  to: z
    .string()
    .trim()
    .refine(
      (to) => email.safeParse(to).success || phone.safeParse(to).success,
      "Enter an email address, or a phone number such as +639171234567",
    ),
});

export const DashboardInvitePasswordFormSchema = z
  .object({
    password: z.string().min(12, "Use at least 12 characters.").max(128, "Use at most 128 characters."),
    repeat: z.string(),
    email: z.union([z.literal(""), z.email("Enter your email address.")]),
  })
  .refine((form) => form.password === form.repeat, { path: ["repeat"], message: "The passwords do not match." });

export type DashboardInviteForm = z.infer<typeof DashboardInviteFormSchema>;
export type DashboardInvitePasswordForm = z.infer<typeof DashboardInvitePasswordFormSchema>;
