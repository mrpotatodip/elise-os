import type { StoreListItem } from "@repo/contracts";

import { DashboardCheckboxField } from "./dashboard-checkbox-field.tsx";

export type DashboardStaffStoresFieldProps = {
  readonly stores: readonly StoreListItem[];
  readonly offersAll: boolean;
  readonly value: string[] | null;
  readonly onChange: (storeIds: string[] | null) => void;
  readonly message: string | undefined;
};

// -----
// `null` is every store, also one added later.
// -----
export function DashboardStaffStoresField({
  stores,
  offersAll,
  value,
  onChange,
  message,
}: DashboardStaffStoresFieldProps) {
  return (
    <fieldset className="grid gap-2" aria-describedby={message === undefined ? undefined : "staff-stores-error"}>
      <legend className="mb-2 text-sm font-medium leading-none">Stores</legend>
      {offersAll ? (
        <DashboardCheckboxField
          id="staff-all-stores"
          label="All stores"
          checked={value === null}
          onChange={(checked) => onChange(checked ? null : [])}
        />
      ) : null}
      {value === null ? null : (
        <div className="grid gap-2 pl-6">
          {stores.map((store) => (
            <DashboardCheckboxField
              key={store.id}
              id={`staff-store-${store.id}`}
              label={store.name}
              checked={value.includes(store.id)}
              onChange={(checked) => onChange(checked ? [...value, store.id] : value.filter((id) => id !== store.id))}
            />
          ))}
        </div>
      )}
      {message === undefined ? null : (
        <p id="staff-stores-error" role="alert" className="text-xs text-status-danger">
          {message}
        </p>
      )}
    </fieldset>
  );
}
