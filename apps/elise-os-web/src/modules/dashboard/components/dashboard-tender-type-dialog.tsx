import { useForm } from "@tanstack/react-form";

import { TenderKindSchema } from "@repo/contracts";

import { useDashboardStoreSettingsActions } from "../hooks/use-dashboard-store-settings.ts";
import {
  DashboardTenderTypeFormSchema,
  type DashboardTenderTypeForm,
} from "../schemas/dashboard-store-settings-forms.ts";
import { dashboardKeyOf } from "../utils/dashboard-key.ts";
import { TENDER_TRAITS, tenderKindLabel } from "../utils/dashboard-tender-labels.ts";
import { DashboardCheckboxField } from "./dashboard-checkbox-field.tsx";
import { DashboardFormDialog } from "./dashboard-form-dialog.tsx";
import { DashboardKeyField } from "./dashboard-key-field.tsx";
import { DashboardSelectField } from "./dashboard-select-field.tsx";
import { DashboardTextField } from "./dashboard-text-field.tsx";

export type DashboardTenderTypeDialogProps = {
  readonly onClose: () => void;
};

const KIND_OPTIONS = TenderKindSchema.options.map((kind) => ({ value: kind, label: tenderKindLabel(kind) }));

const EMPTY: DashboardTenderTypeForm = {
  name: "",
  key: "",
  kind: "cash",
  opensDrawer: false,
  needsReference: false,
  givesChange: false,
  takesTips: false,
};

export function DashboardTenderTypeDialog({ onClose }: DashboardTenderTypeDialogProps) {
  const { addTenderType } = useDashboardStoreSettingsActions();
  const form = useForm({
    defaultValues: EMPTY,
    validators: { onSubmit: DashboardTenderTypeFormSchema },
    onSubmit: ({ value }) =>
      addTenderType.mutate({ ...value, key: dashboardKeyOf(value.name, value.key) }, { onSuccess: onClose }),
  });
  return (
    <DashboardFormDialog
      title="Add tender type"
      action="Add tender type"
      pending={addTenderType.isPending}
      error={addTenderType.error}
      onSubmit={() => void form.handleSubmit()}
      onClose={onClose}
    >
      <form.Field name="name">
        {(field) => (
          <DashboardTextField
            id="tender-name"
            label="Name"
            value={field.state.value}
            message={field.state.meta.errors[0]?.message}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
      <form.Field name="kind">
        {(field) => (
          <DashboardSelectField
            id="tender-kind"
            label="Kind"
            value={field.state.value}
            options={KIND_OPTIONS}
            onChange={(value) => field.handleChange(TenderKindSchema.parse(value))}
          />
        )}
      </form.Field>
      <div className="grid gap-2 sm:grid-cols-2">
        {TENDER_TRAITS.map((trait) => (
          <form.Field key={trait.name} name={trait.name}>
            {(field) => (
              <DashboardCheckboxField
                id={`tender-${trait.name}`}
                label={trait.label}
                checked={field.state.value}
                onChange={field.handleChange}
              />
            )}
          </form.Field>
        ))}
      </div>
      <form.Field name="key">
        {(field) => (
          <form.Subscribe selector={(state) => state.values.name}>
            {(name) => (
              <DashboardKeyField
                id="tender-key"
                name={name}
                value={field.state.value}
                message={field.state.meta.errors[0]?.message}
                onChange={field.handleChange}
              />
            )}
          </form.Subscribe>
        )}
      </form.Field>
    </DashboardFormDialog>
  );
}
