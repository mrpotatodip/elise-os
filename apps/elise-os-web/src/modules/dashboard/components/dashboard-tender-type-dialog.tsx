import { useForm } from "@tanstack/react-form";

import { TenderKindSchema } from "@repo/contracts";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from "#/components/ui/dialog";

import { useDashboardStoreSettingsActions } from "../hooks/use-dashboard-store-settings.ts";
import {
  DashboardTenderTypeFormSchema,
  type DashboardTenderTypeForm,
} from "../schemas/dashboard-store-settings-forms.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { TENDER_TRAITS, tenderKindLabel } from "../utils/dashboard-tender-labels.ts";
import { DashboardCheckboxField } from "./dashboard-checkbox-field.tsx";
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
    onSubmit: ({ value }) => addTenderType.mutate(value, { onSuccess: onClose }),
  });
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add tender type</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <form
            noValidate
            className="grid gap-5"
            onSubmit={(event) => {
              event.preventDefault();
              void form.handleSubmit();
            }}
          >
            {(["name", "key"] as const).map((name) => (
              <form.Field key={name} name={name}>
                {(field) => (
                  <DashboardTextField
                    id={`tender-${name}`}
                    label={name === "name" ? "Name" : "Key"}
                    value={field.state.value}
                    message={field.state.meta.errors[0]?.message}
                    onChange={field.handleChange}
                  />
                )}
              </form.Field>
            ))}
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
            {addTenderType.error === null ? null : <Alert>{dashboardProblem(addTenderType.error)}</Alert>}
            <Button type="submit" size="large" disabled={addTenderType.isPending}>
              {addTenderType.isPending ? "Please wait…" : "Save"}
            </Button>
          </form>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
