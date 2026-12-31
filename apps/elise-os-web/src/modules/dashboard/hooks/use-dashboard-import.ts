import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { CreateImportBody } from "@repo/contracts";

import { useDashboardApi } from "./use-dashboard-api.ts";
import { dashboardKeys } from "./use-dashboard.ts";

export function useDashboardImport() {
  const api = useDashboardApi();
  const queryClient = useQueryClient();

  const preview = useMutation({
    meta: { silent: true },
    mutationFn: (body: CreateImportBody) => api.importCsv({ ...body, mode: "preview" }),
  });
  const apply = useMutation({
    mutationFn: (body: CreateImportBody) => api.importCsv({ ...body, mode: "apply" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: dashboardKeys.all }),
  });
  return { preview, apply };
}
