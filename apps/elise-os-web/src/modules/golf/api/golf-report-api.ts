import { GolfDailyReportSchema } from "@repo/contracts";

import { apiClient } from "#/lib/api-client";

export const golfReportApi = (send: typeof fetch) => {
  const api = apiClient(send);
  return {
    day: (storeId: string, date: string) =>
      api(GolfDailyReportSchema, `/golf/stores/${storeId}/daily-report?${new URLSearchParams({ date })}`),
  };
};
