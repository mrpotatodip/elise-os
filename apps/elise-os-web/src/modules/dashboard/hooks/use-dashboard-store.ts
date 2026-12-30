import { createContext, use } from "react";

import type { StoreListItem } from "@repo/contracts";

export const DashboardStoreContext = createContext<StoreListItem | null>(null);

export const useDashboardStore = () => use(DashboardStoreContext);
