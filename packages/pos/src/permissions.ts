export const POS_PERMISSIONS = ["catalogue.manage", "price.manage"] as const;

export type PosPermission = (typeof POS_PERMISSIONS)[number];
