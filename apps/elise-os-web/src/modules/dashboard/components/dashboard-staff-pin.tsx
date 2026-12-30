import { useForm } from "@tanstack/react-form";

import type { StaffListItem } from "@repo/contracts";

import { useDashboardStaffActions } from "../hooks/use-dashboard-staff-actions.ts";
import { DashboardStaffPinFormSchema, type DashboardStaffPinForm } from "../schemas/dashboard-staff-form.ts";
import { DashboardStaffDialog } from "./dashboard-staff-dialog.tsx";
import { DashboardStaffPinField } from "./dashboard-staff-pin-field.tsx";

export type DashboardStaffPinProps = {
  readonly staff: StaffListItem;
  readonly onClose: () => void;
};

const EMPTY: DashboardStaffPinForm = { pin: "" };

export function DashboardStaffPin({ staff, onClose }: DashboardStaffPinProps) {
  const { setStaffPin } = useDashboardStaffActions();
  const form = useForm({
    defaultValues: EMPTY,
    validators: { onSubmit: DashboardStaffPinFormSchema },
    onSubmit: ({ value }) => setStaffPin.mutate({ staffId: staff.id, pin: value.pin }, { onSuccess: onClose }),
  });
  return (
    <DashboardStaffDialog
      title="Set staff PIN"
      description={`${staff.name} signs in at terminals with it. Setting it also unlocks.`}
      action="Set PIN"
      pending={setStaffPin.isPending}
      error={setStaffPin.error}
      onSubmit={() => void form.handleSubmit()}
      onClose={onClose}
    >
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
