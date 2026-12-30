import {
  ResolvedSyncActionSchema,
  ResolveSyncActionBodySchema,
  SyncActionListSchema,
  type SyncActionQuery,
} from "@repo/contracts";

import { apiClient, json } from "#/lib/api-client";

export const dashboardSyncApi = (send: typeof fetch) => {
  const api = apiClient(send);
  return {
    actions: (storeId: string, status: SyncActionQuery["status"]) =>
      api(SyncActionListSchema, `/pos/stores/${storeId}/sync-actions?${new URLSearchParams({ status })}`),
    resolve: (commandId: string, note: string) =>
      api(
        ResolvedSyncActionSchema,
        `/pos/sync-actions/${encodeURIComponent(commandId)}`,
        json("PATCH", JSON.stringify(ResolveSyncActionBodySchema.parse({ status: "resolved", note }))),
      ),
  };
};
