import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Skeleton } from "#/components/ui/skeleton";
import { cn } from "#/lib/cn";

import { dashboardProblem } from "../utils/dashboard-problems.ts";

export type DashboardLoadStateProps = {
  readonly error: Error | null;
  readonly onRetry: () => void;
};

export function DashboardLoadState({ error, onRetry }: DashboardLoadStateProps) {
  if (error === null) {
    return (
      <div role="status" className="grid gap-4 p-5">
        <span className="sr-only">Loading…</span>
        {["w-2/3", "w-full", "w-5/6", "w-1/2"].map((width) => (
          <Skeleton key={width} className={cn("h-4", width)} />
        ))}
      </div>
    );
  }
  return (
    <div className="grid justify-items-start gap-3 p-5">
      <Alert variant="destructive">{dashboardProblem(error)}</Alert>
      <Button variant="outline" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
