import { StaffPinSchema } from "@repo/contracts";
import { z } from "zod";

const roleId = z.string().min(1, "Pick a role");
const storeIds = z.array(z.string()).min(1, "Pick at least one store").nullable();

export const DashboardStaffAddFormSchema = z.object({
  name: z.string().trim().min(1, "Enter a name"),
  roleId,
  storeIds,
  pin: StaffPinSchema,
});
export const DashboardStaffAccessFormSchema = z.object({ roleId, storeIds });
export const DashboardStaffPinFormSchema = z.object({ pin: StaffPinSchema });

export type DashboardStaffAddForm = z.infer<typeof DashboardStaffAddFormSchema>;
export type DashboardStaffAccessForm = z.infer<typeof DashboardStaffAccessFormSchema>;
export type DashboardStaffPinForm = z.infer<typeof DashboardStaffPinFormSchema>;
