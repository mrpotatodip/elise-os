import { useDashboardStoresPending } from "../hooks/use-dashboard-stores-pending.ts";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";
import { DashboardSkeleton } from "./dashboard-skeleton.tsx";

export type DashboardNoStoreProps = {
  readonly title: string;
  readonly hint: string;
};

export function DashboardNoStore({ title, hint }: DashboardNoStoreProps) {
  if (!useDashboardStoresPending()) return <DashboardPageHeader title={title} description={hint} />;
  return (
    <>
      <DashboardPageHeader title={title} />
      <DashboardSkeleton />
    </>
  );
}
