import { createContext, use } from "react";

// -----
// True while the header's store list is still being read, so a screen does not
// ask to pick a store it is about to be given.
// -----
export const DashboardStoresPendingContext = createContext(false);

export const useDashboardStoresPending = () => use(DashboardStoresPendingContext);
