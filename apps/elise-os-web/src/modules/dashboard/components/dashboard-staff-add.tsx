import { useForm } from "@tanstack/react-form";

import type { StoreListItem } from "@repo/contracts";

import { Field } from "#/components/ui/field";
import { Input } from "#/components/ui/input";

import { useDashboardStaffActions } from "../hooks/use-dashboard-staff-actions.ts";
import { useDashboardMe } from "../hooks/use-dashboard.ts";
import { DashboardStaffAddFormSchema, type DashboardStaffAddForm } from "../schemas/dashboard-staff-form.ts";
import { DashboardStaffDialog } from "./dashboard-staff-dialog.tsx";
import { DashboardStaffPinField } from "./dashboard-staff-pin-field.tsx";
import { DashboardStaffRoleField } from "./dashboard-staff-role-field.tsx";
import { DashboardStaffStoresField } from "./dashboard-staff-stores-field.tsx";

export type DashboardStaffAddProps = {
  readonly stores: readonly StoreListItem[];
  readonly onClose: () => void;
};

const EMPTY: DashboardStaffAddForm = { name: "", roleId: "", storeIds: null, pin: "" };

export function DashboardStaffAdd({ stores, onClose }: DashboardStaffAddProps) {
  const { addStaff } = useDashboardStaffActions();
  const allStores = useDashboardMe().data?.allStores === true;
  const form = useForm({
    defaultValues: allStores ? EMPTY : { ...EMPTY, storeIds: [] },
    validators: { onSubmit: DashboardStaffAddFormSchema },
    onSubmit: ({ value }) => addStaff.mutate({ ...value, name: value.name.trim() }, { onSuccess: onClose }),
  });
  return (
    <DashboardStaffDialog
      title="Add staff"
      description="A new person with a staff PIN for the terminals."
      action="Add staff"
      pending={addStaff.isPending}
      error={addStaff.error}
      onSubmit={() => void form.handleSubmit()}
      onClose={onClose}
    >
      <form.Field name="name">
        {(field) => {
          const message = field.state.meta.errors[0]?.message;
          return (
            <Field id="staff-name" label="Name" message={message}>
              <Input
                id="staff-name"
                density="compact"
                autoComplete="off"
                value={field.state.value}
                onChange={(event) => field.handleChange(event.target.value)}
                aria-invalid={message !== undefined}
                aria-describedby={message === undefined ? undefined : "staff-name-error"}
              />
            </Field>
          );
        }}
      </form.Field>
      <form.Field name="roleId">
        {(field) => (
          <DashboardStaffRoleField
            value={field.state.value}
            onChange={field.handleChange}
            message={field.state.meta.errors[0]?.message}
          />
        )}
      </form.Field>
      <form.Field name="storeIds">
        {(field) => (
          <DashboardStaffStoresField
            stores={stores}
            offersAll={allStores}
            value={field.state.value}
            onChange={field.handleChange}
            message={field.state.meta.errors[0]?.message}
          />
        )}
      </form.Field>
      <form.Field name="pin">
        {(field) => (
          <DashboardStaffPinField
            value={field.state.value}
            onChange={field.handleChange}
            message={field.state.meta.errors[0]?.message}
          />
        )}
      </form.Field>
    </DashboardStaffDialog>
  );
}
