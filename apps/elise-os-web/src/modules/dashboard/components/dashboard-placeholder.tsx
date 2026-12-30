import { useRouterState } from "@tanstack/react-router";

import { screenAt } from "../utils/dashboard-navigation.ts";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";

// -----
// Stands where a screen is not built. A route of its own under `/dashboard`
// takes its place.
// -----
export function DashboardPlaceholder() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const screen = screenAt(pathname);
  return (
    <DashboardPageHeader
      title={screen?.title ?? "Home"}
      description={screen === undefined ? "Pick a screen from the sidebar." : "This screen is not built yet."}
    />
  );
}
