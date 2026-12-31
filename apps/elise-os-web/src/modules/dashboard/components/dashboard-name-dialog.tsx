import { useForm } from "@tanstack/react-form";

import { dashboardKeyOf } from "../utils/dashboard-key.ts";
import { DashboardFormDialog } from "./dashboard-form-dialog.tsx";
import { DashboardKeyField } from "./dashboard-key-field.tsx";
import { DashboardTextField } from "./dashboard-text-field.tsx";

export type DashboardNameDialogProps = {
  readonly title: string;
  readonly description?: string;
  readonly action: string;
  readonly id: string;
  readonly label: string;
  readonly keyed?: boolean;
  readonly pending: boolean;
  readonly error: Error | null;
  readonly onSave: (saved: { name: string; key: string }) => void;
  readonly onClose: () => void;
};

// -----
// A thing that is only a name, and for some a key made from it.
// -----
export function DashboardNameDialog(props: DashboardNameDialogProps) {
  const { title, description, action, id, label, keyed = false, pending, error, onSave, onClose } = props;
  const form = useForm({
    defaultValues: { name: "", key: "" },
    onSubmit: ({ value }) => onSave({ name: value.name.trim(), key: dashboardKeyOf(value.name, value.key) }),
  });
  return (
    <DashboardFormDialog
      title={title}
      {...(description === undefined ? {} : { description })}
      action={action}
      pending={pending}
      error={error}
      onSubmit={() => void form.handleSubmit()}
      onClose={onClose}
    >
      <form.Field
        name="name"
        validators={{ onSubmit: ({ value }) => (value.trim() === "" ? "Enter a name" : undefined) }}
      >
        {(field) => (
          <DashboardTextField
            id={`${id}-name`}
            label={label}
            value={field.state.value}
            message={field.state.meta.errors[0]}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
      {keyed ? (
        <form.Field name="key">
          {(field) => (
            <form.Subscribe selector={(state) => state.values.name}>
              {(name) => (
                <DashboardKeyField
                  id={`${id}-key`}
                  name={name}
                  value={field.state.value}
                  onChange={field.handleChange}
                />
              )}
            </form.Subscribe>
          )}
        </form.Field>
      ) : null}
    </DashboardFormDialog>
  );
}
