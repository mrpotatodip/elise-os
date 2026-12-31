import { useForm } from "@tanstack/react-form";

import { DashboardFormDialog, DashboardTextField } from "#/modules/dashboard";

import { OutletFormSchema } from "../schemas/golf-outlet-form.ts";

export type GolfOutletFormProps = {
  readonly pending: boolean;
  readonly error: Error | null;
  readonly onAdd: (name: string) => void;
  readonly onClose: () => void;
};

export function GolfOutletForm({ pending, error, onAdd, onClose }: GolfOutletFormProps) {
  const form = useForm({
    defaultValues: { name: "" },
    validators: { onSubmit: OutletFormSchema },
    onSubmit: ({ value }) => onAdd(value.name.trim()),
  });

  return (
    <DashboardFormDialog
      title="Add outlet"
      description="A place that sells, such as a tee house. Put terminals in it afterwards."
      action="Add outlet"
      pending={pending}
      error={error}
      onSubmit={() => void form.handleSubmit()}
      onClose={onClose}
    >
      <form.Field name="name">
        {(field) => (
          <DashboardTextField
            id="outlet-name"
            label="Outlet name"
            value={field.state.value}
            message={field.state.meta.errors[0]?.message}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
    </DashboardFormDialog>
  );
}
