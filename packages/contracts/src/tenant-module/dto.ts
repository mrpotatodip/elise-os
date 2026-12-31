import { z } from "zod";

export const TenantModuleListItemSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  modules: z.array(z.string()),
  roles: z.array(z.string()),
});
export const TenantModuleListSchema = z.array(TenantModuleListItemSchema);
export const TenantModuleParamSchema = z.object({ tenantId: z.uuid(), module: z.string() });
export const SetTenantModuleBodySchema = z.object({ on: z.boolean(), role: z.string().min(1).optional() });

export type TenantModuleListItem = z.infer<typeof TenantModuleListItemSchema>;
export type TenantModuleList = z.infer<typeof TenantModuleListSchema>;
export type TenantModuleParam = z.infer<typeof TenantModuleParamSchema>;
export type SetTenantModuleBody = z.infer<typeof SetTenantModuleBodySchema>;
