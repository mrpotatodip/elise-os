import { useForm } from "@tanstack/react-form";

import type { Holiday } from "@repo/contracts";

import { useDashboardStoreSettingsActions } from "../hooks/use-dashboard-store-settings.ts";
import { DashboardHolidayFormSchema } from "../schemas/dashboard-store-settings-forms.ts";
import { DashboardFormDialog } from "./dashboard-form-dialog.tsx";
import { DashboardTextField } from "./dashboard-text-field.tsx";

export type DashboardHolidayDialogProps = {
  readonly storeId: string;
  readonly holiday?: Holiday;
  readonly onClose: () => void;
};

export function DashboardHolidayDialog({ storeId, holiday, onClose }: DashboardHolidayDialogProps) {
  const { setHoliday } = useDashboardStoreSettingsActions();
  const form = useForm({
    defaultValues: { date: holiday?.date ?? "", name: holiday?.name ?? "" },
    validators: { onSubmit: DashboardHolidayFormSchema },
    onSubmit: ({ value }) => setHoliday.mutate({ storeId, holiday: value }, { onSuccess: onClose }),
  });
  return (
    <DashboardFormDialog
      title={holiday === undefined ? "Add holiday" : "Rename holiday"}
      action={holiday === undefined ? "Add holiday" : "Save name"}
      pending={setHoliday.isPending}
      error={setHoliday.error}
      onSubmit={() => void form.handleSubmit()}
      onClose={onClose}
    >
      <form.Field name="date">
        {(field) => (
          <DashboardTextField
            id="holiday-date"
            label="Date"
            type="date"
            disabled={holiday !== undefined}
            value={field.state.value}
            message={field.state.meta.errors[0]?.message}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
      <form.Field name="name">
        {(field) => (
          <DashboardTextField
            id="holiday-name"
            label="Name"
            value={field.state.value}
            message={field.state.meta.errors[0]?.message}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
    </DashboardFormDialog>
  );
}
