import type { StoreListItem } from "@repo/contracts";

import { Button } from "#/components/ui/button";
import { Select } from "#/components/ui/select";
import { Skeleton } from "#/components/ui/skeleton";

import { dashboardProblem } from "../utils/dashboard-problems.ts";

export type DashboardStorePickerProps = {
  readonly stores: readonly StoreListItem[] | undefined;
  readonly error: Error | null;
  readonly selected: string | undefined;
  readonly onSelect: (storeId: string) => void;
  readonly onRetry: () => void;
};

export function DashboardStorePicker({ stores, error, selected, onSelect, onRetry }: DashboardStorePickerProps) {
  if (stores === undefined) {
    return error === null ? (
      <div role="status">
        <span className="sr-only">Loading stores…</span>
        <Skeleton className="h-9 w-56" />
      </div>
    ) : (
      <div className="flex items-center gap-2">
        <p role="alert" className="text-sm text-status-danger">
          {dashboardProblem(error)}
        </p>
        <Button variant="outline" onClick={onRetry}>
          Try again
        </Button>
      </div>
    );
  }
  if (stores.length === 0) return <p className="text-sm text-muted-foreground">No store</p>;
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden className="text-sm text-muted-foreground">
        Store
      </span>
      <Select
        aria-label="Store"
        density="compact"
        className="w-56"
        value={selected}
        onChange={(event) => onSelect(event.target.value)}
      >
        {stores.map((store) => (
          <option key={store.id} value={store.id}>
            {store.name}
          </option>
        ))}
      </Select>
    </div>
  );
}
