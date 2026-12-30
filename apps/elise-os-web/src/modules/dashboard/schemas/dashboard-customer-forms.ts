import { z } from "zod";

const name = z.string().trim().min(1, "Enter a name");
const phone = z.string().trim().regex(/\d/u, "A phone number has digits");
const email = z.email("Enter an email address");
const idNumber = z
  .string()
  .trim()
  .regex(/[\da-z]/iu, "An ID number has letters or digits");
const idKind = z.enum(["tin", "senior", "pwd"]);

export const DashboardCustomerAddFormSchema = z.object({
  kind: z.enum(["person", "organisation"]),
  name,
  phone: z.union([z.literal(""), phone]),
  email: z.union([z.literal(""), email]),
  idKind,
  idNumber: z.union([z.literal(""), idNumber]),
});
export const DashboardCustomerDetailsFormSchema = z.object({
  name,
  givenName: z.string(),
  familyName: z.string(),
  birthDate: z.string(),
  legalName: z.string(),
  tradeName: z.string(),
});
export const DashboardCustomerContactFormSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("phone"), value: phone }),
  z.object({ kind: z.literal("email"), value: email }),
]);
export const DashboardCustomerAddressFormSchema = z.object({
  line1: z.string().trim().min(1, "Enter the street address"),
  line2: z.string(),
  city: z.string(),
  province: z.string(),
  postalCode: z.string(),
  country: z.string(),
});
export const DashboardCustomerTaxIdFormSchema = z.object({ kind: idKind, number: idNumber });
export const DashboardCustomerGroupFormSchema = z.object({
  name,
  key: z.string().trim().min(1, "Enter a key"),
});

export type DashboardCustomerAddForm = z.infer<typeof DashboardCustomerAddFormSchema>;
export type DashboardCustomerDetailsForm = z.infer<typeof DashboardCustomerDetailsFormSchema>;
export type DashboardCustomerContactForm = z.infer<typeof DashboardCustomerContactFormSchema>;
export type DashboardCustomerAddressForm = z.infer<typeof DashboardCustomerAddressFormSchema>;
export type DashboardCustomerTaxIdForm = z.infer<typeof DashboardCustomerTaxIdFormSchema>;
