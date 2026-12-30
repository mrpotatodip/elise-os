import {
  AcknowledgedSchema,
  DailySummarySchema,
  MeSchema,
  SelectedTenantSchema,
  SelectTenantBodySchema,
  ShiftReportListSchema,
  ShiftReportSchema,
  SignInBodySchema,
  StoreListItemSchema,
  StoreSchema,
  type Me,
  type SignInBody,
} from "@repo/contracts";

import { ApiFailure, apiClient } from "#/lib/api-client";

import { dashboardCatalogueApi } from "./dashboard-catalogue-api.ts";
import { dashboardCustomerApi } from "./dashboard-customer-api.ts";
import { dashboardImportApi } from "./dashboard-import-api.ts";
import { dashboardInviteApi } from "./dashboard-invite-api.ts";
import { dashboardPriceApi } from "./dashboard-price-api.ts";
import { dashboardRoleApi } from "./dashboard-role-api.ts";
import { dashboardStaffApi } from "./dashboard-staff-api.ts";
import { dashboardStoreSettingsApi } from "./dashboard-store-settings-api.ts";
import { dashboardSyncApi } from "./dashboard-sync-api.ts";
import { dashboardTerminalApi } from "./dashboard-terminal-api.ts";

const json = (method: string, body: string): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body,
});

export type DashboardApi = ReturnType<typeof dashboardApi>;

// -----
// The session cookie goes with every request of its own: the app calls its own
// origin under `/api`.
// -----
export const dashboardApi = (send: typeof fetch) => {
  const api = apiClient(send);
  const selectTenant = (tenantId: string) =>
    api(SelectedTenantSchema, "/me/tenant", json("PUT", JSON.stringify(SelectTenantBodySchema.parse({ tenantId }))));

  return {
    catalogue: dashboardCatalogueApi(send),
    customers: dashboardCustomerApi(send),
    prices: dashboardPriceApi(send),
    importCsv: dashboardImportApi(send),
    roles: dashboardRoleApi(send),
    staff: dashboardStaffApi(send),
    storeSettings: dashboardStoreSettingsApi(send),
    syncActions: dashboardSyncApi(send),
    invites: dashboardInviteApi(send),
    terminals: dashboardTerminalApi(send),
    selectTenant,
    signIn: (body: SignInBody) =>
      api(AcknowledgedSchema, "/auth/sign-in/email", json("POST", JSON.stringify(SignInBodySchema.parse(body)))),
    signOut: () => api(AcknowledgedSchema, "/auth/sign-out", { method: "POST" }),
    stores: () => api(StoreListItemSchema.array(), "/stores"),
    store: (storeId: string) => api(StoreSchema, `/stores/${storeId}`),
    shifts: (storeId: string, date: string) =>
      api(ShiftReportListSchema, `/pos/stores/${storeId}/shifts?${new URLSearchParams({ date })}`),
    shift: (shiftId: string) => api(ShiftReportSchema, `/pos/shifts/${encodeURIComponent(shiftId)}`),
    dailySummary: (storeId: string, date: string) =>
      api(DailySummarySchema, `/pos/stores/${storeId}/daily-summary?${new URLSearchParams({ date })}`),
    // -----
    // `null` is nobody signed in. A login with one tenant has nothing to pick,
    // so it is picked here.
    // -----
    me: async (): Promise<Me | null> => {
      try {
        const me = await api(MeSchema, "/me");
        const [only, ...others] = me.tenants;
        if (me.tenantId !== null || only === undefined || others.length > 0) return me;
        await selectTenant(only.id);
        return await api(MeSchema, "/me");
      } catch (error) {
        if (error instanceof ApiFailure && error.code === "UNAUTHORIZED") return null;
        throw error;
      }
    },
  };
};
