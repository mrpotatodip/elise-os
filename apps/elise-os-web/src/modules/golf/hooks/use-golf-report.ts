import { useQuery } from "@tanstack/react-query";

import { golfReportApi } from "../api/golf-report-api.ts";
import { golfKeys } from "./use-golf-outlets.ts";

export const useGolfDailyReport = (send: typeof fetch, storeId: string, date: string) =>
  useQuery({
    queryKey: [...golfKeys.all, "daily-report", storeId, date],
    queryFn: () => golfReportApi(send).day(storeId, date),
  });
