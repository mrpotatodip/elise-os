import { dashboardKeys } from "#/modules/dashboard";

// -----
// Under the dashboard's root, so signing out or switching tenant drops them.
// -----
export const golfKeys = {
  all: [...dashboardKeys.all, "golf"] as const,
  outlets: (storeId: string) => [...golfKeys.all, "outlets", storeId] as const,
  caddies: (tenantId: string) => [...golfKeys.all, "caddies", tenantId] as const,
  members: (tenantId: string) => [...golfKeys.all, "members", tenantId] as const,
  memberCustomers: (tenantId: string, q: string) => [...golfKeys.all, "member-customers", tenantId, q] as const,
  chargeTypes: (tenantId: string) => [...golfKeys.all, "charge-types", tenantId] as const,
  dailyReport: (storeId: string, date: string) => [...golfKeys.all, "daily-report", storeId, date] as const,
};
