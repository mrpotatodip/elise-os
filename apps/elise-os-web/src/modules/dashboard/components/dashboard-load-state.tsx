import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";

import { dashboardProblem } from "../utils/dashboard-problems.ts";

export type DashboardLoadStateProps = {
  readonly error: Error | null;
  readonly onRetry: () => void;
};

export function DashboardLoadState({ error, onRetry }: DashboardLoadStateProps) {
  if (error === null) return <p className="px-5 py-4 text-sm text-muted-foreground">Loading…</p>;
  return (
    <div className="grid justify-items-start gap-3 p-5">
      <Alert>{dashboardProblem(error)}</Alert>
      <Button size="compact" variant="secondary" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
