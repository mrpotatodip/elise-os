import { useForm } from "@tanstack/react-form";

import type { StaffListItem, StoreListItem } from "@repo/contracts";

import { useDashboardStaffActions } from "../hooks/use-dashboard-staff-actions.ts";
import { useDashboardMe } from "../hooks/use-dashboard.ts";
import { DashboardStaffAccessFormSchema, type DashboardStaffAccessForm } from "../schemas/dashboard-staff-form.ts";
import { DashboardStaffDialog } from "./dashboard-staff-dialog.tsx";
import { DashboardStaffRoleField } from "./dashboard-staff-role-field.tsx";
import { DashboardStaffStoresField } from "./dashboard-staff-stores-field.tsx";

export type DashboardStaffAccessProps = {
  readonly staff: StaffListItem;
  readonly stores: readonly StoreListItem[];
  readonly onClose: () => void;
};

export function DashboardStaffAccess({ staff, stores, onClose }: DashboardStaffAccessProps) {
  const { changeStaff } = useDashboardStaffActions();
  const allStores = useDashboardMe().data?.allStores === true;
  const defaultValues: DashboardStaffAccessForm = { roleId: staff.roleId, storeIds: staff.storeIds };
  const form = useForm({
    defaultValues,
    validators: { onSubmit: DashboardStaffAccessFormSchema },
    onSubmit: ({ value }) => changeStaff.mutate({ staffId: staff.id, body: value }, { onSuccess: onClose }),
  });
  return (
    <DashboardStaffDialog
      title="Change role or stores"
      description={staff.name}
      action="Save"
      pending={changeStaff.isPending}
      error={changeStaff.error}
      onSubmit={() => void form.handleSubmit()}
      onClose={onClose}
    >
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
    </DashboardStaffDialog>
  );
}
