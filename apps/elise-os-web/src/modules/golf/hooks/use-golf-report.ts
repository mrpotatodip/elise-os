import { useQuery } from "@tanstack/react-query";

import { golfReportApi } from "../api/golf-report-api.ts";
import { golfKeys } from "./golf-keys.ts";

export const useGolfDailyReport = (send: typeof fetch, storeId: string, date: string) =>
  useQuery({
    queryKey: golfKeys.dailyReport(storeId, date),
    queryFn: () => golfReportApi(send).day(storeId, date),
  });
