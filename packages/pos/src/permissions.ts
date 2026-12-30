export const POS_PERMISSIONS = [
  "catalogue.manage",
  "price.manage",
  "price.open",
  "tender.manage",
  "report.view",
] as const;

export type PosPermission = (typeof POS_PERMISSIONS)[number];
