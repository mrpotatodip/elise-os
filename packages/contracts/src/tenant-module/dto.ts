import { z } from "zod";

export const TenantModulesListItemSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  modules: z.array(z.string()),
  roles: z.array(z.string()),
});
export const TenantModulesListSchema = z.array(TenantModulesListItemSchema);
export const TenantModuleParamSchema = z.object({ tenantId: z.uuid(), module: z.string() });
export const SetTenantModuleBodySchema = z.object({ on: z.boolean(), role: z.string().min(1).optional() });

export type TenantModulesListItem = z.infer<typeof TenantModulesListItemSchema>;
export type TenantModulesList = z.infer<typeof TenantModulesListSchema>;
export type TenantModuleParam = z.infer<typeof TenantModuleParamSchema>;
export type SetTenantModuleBody = z.infer<typeof SetTenantModuleBodySchema>;
