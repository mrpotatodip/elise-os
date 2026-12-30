import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";

import { dashboardProblem } from "../utils/dashboard-problems.ts";

export type DashboardLoadProps = {
  readonly error: Error | null;
  readonly onRetry: () => void;
};

export function DashboardLoad({ error, onRetry }: DashboardLoadProps) {
  if (error === null) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Loading…
      </p>
    );
  }
  return (
    <div className="grid justify-items-start gap-3">
      <Alert>{dashboardProblem(error)}</Alert>
      <Button variant="secondary" size="compact" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
