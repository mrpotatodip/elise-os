import type { StoreListItem } from "@repo/contracts";

import { Checkbox } from "#/components/ui/checkbox";

export type DashboardStaffStoresFieldProps = {
  readonly stores: readonly StoreListItem[];
  readonly value: string[] | null;
  readonly onChange: (storeIds: string[] | null) => void;
  readonly message: string | undefined;
};

// -----
// `null` is every store, also one added later.
// -----
export function DashboardStaffStoresField({ stores, value, onChange, message }: DashboardStaffStoresFieldProps) {
  return (
    <fieldset className="grid gap-2" aria-describedby={message === undefined ? undefined : "staff-stores-error"}>
      <legend className="mb-2 text-sm font-medium leading-none">Stores</legend>
      <label className="flex items-start gap-2.5 text-sm">
        <Checkbox checked={value === null} onCheckedChange={(checked) => onChange(checked ? null : [])} />
        All stores
      </label>
      {value === null
        ? null
        : stores.map((store) => (
            <label key={store.id} className="flex items-start gap-2.5 pl-6 text-sm">
              <Checkbox
                checked={value.includes(store.id)}
                onCheckedChange={(checked) =>
                  onChange(checked ? [...value, store.id] : value.filter((id) => id !== store.id))
                }
              />
              {store.name}
            </label>
          ))}
      {message === undefined ? null : (
        <p id="staff-stores-error" role="alert" className="text-xs text-status-danger">
          {message}
        </p>
      )}
    </fieldset>
  );
}
