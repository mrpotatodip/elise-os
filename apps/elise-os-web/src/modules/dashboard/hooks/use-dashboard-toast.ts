import { createContext, use } from "react";

import type { DashboardToasts } from "../utils/dashboard-toasts.ts";

export const DashboardToastContext = createContext<DashboardToasts | null>(null);

// -----
// A screen rendered without the provider, as in a test of one dialog, says
// nothing.
// -----
export const useDashboardToast = () => {
  const toasts = use(DashboardToastContext);
  return (text: string, undo?: () => void) => toasts?.show(text, undo);
};
