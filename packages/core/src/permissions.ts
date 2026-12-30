export const CORE_PERMISSIONS = ["customer.manage", "party.view_ids", "staff.manage", "store.manage"] as const;

export type CorePermission = (typeof CORE_PERMISSIONS)[number];
