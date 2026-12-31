import { z } from "zod";

export const StaffTenantSchema = z.object({ id: z.uuid(), name: z.string() });
export const MeSchema = z.object({
  login: z.object({ id: z.uuid(), email: z.string(), name: z.string() }),
  tenants: z.array(StaffTenantSchema),
  tenantId: z.uuid().nullable(),
  permissions: z.array(z.string()).optional(),
  modules: z.array(z.string()).optional(),
  allStores: z.boolean().optional(),
  currency: z.string().optional(),
  superuser: z.boolean().optional(),
});
export const SelectTenantBodySchema = z.object({ tenantId: z.uuid() });
export const SelectedTenantSchema = z.object({ tenantId: z.uuid() });

export type StaffTenant = z.infer<typeof StaffTenantSchema>;
export type Me = z.infer<typeof MeSchema>;
export type SelectTenantBody = z.infer<typeof SelectTenantBodySchema>;
export type SelectedTenant = z.infer<typeof SelectedTenantSchema>;
