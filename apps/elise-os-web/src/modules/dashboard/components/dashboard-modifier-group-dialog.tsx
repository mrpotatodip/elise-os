import { useForm } from "@tanstack/react-form";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from "#/components/ui/dialog";

import { useDashboardCatalogueActions } from "../hooks/use-dashboard-catalogue-actions.ts";
import { useDashboardProducts } from "../hooks/use-dashboard-catalogue.ts";
import {
  DashboardModifierGroupFormSchema,
  type DashboardModifierGroupForm,
} from "../schemas/dashboard-catalogue-forms.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { dashboardSkuOptions } from "../utils/dashboard-sku-options.ts";
import { DashboardCheckboxField } from "./dashboard-checkbox-field.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardSelectField } from "./dashboard-select-field.tsx";
import { DashboardTextField } from "./dashboard-text-field.tsx";

export type DashboardModifierGroupDialogProps = { readonly onClose: () => void };

const EMPTY: DashboardModifierGroupForm = {
  name: "",
  required: false,
  minPicks: "0",
  maxPicks: "1",
  choices: [{ skuId: "" }],
};

const TEXT = { name: "Name", minPicks: "Fewest picks", maxPicks: "Most picks" } as const;

export function DashboardModifierGroupDialog({ onClose }: DashboardModifierGroupDialogProps) {
  const { addModifierGroup } = useDashboardCatalogueActions();
  const products = useDashboardProducts({ archived: "false" });
  const options = dashboardSkuOptions(products.data);
  const form = useForm({
    defaultValues: EMPTY,
    validators: { onSubmit: DashboardModifierGroupFormSchema },
    onSubmit: ({ value }) => {
      const body = { ...value, minPicks: Number(value.minPicks), maxPicks: Number(value.maxPicks) };
      addModifierGroup.mutate(body, { onSuccess: onClose });
    },
  });
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add modifier group</DialogTitle>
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
            {(["name", "minPicks", "maxPicks"] as const).map((name) => (
              <form.Field key={name} name={name}>
                {(field) => (
                  <DashboardTextField
                    id={`modifier-${name}`}
                    label={TEXT[name]}
                    value={field.state.value}
                    message={field.state.meta.errors[0]?.message}
                    onChange={field.handleChange}
                  />
                )}
              </form.Field>
            ))}
            <form.Field name="required">
              {(field) => (
                <DashboardCheckboxField
                  id="modifier-required"
                  label="Staff must pick"
                  checked={field.state.value}
                  onChange={field.handleChange}
                />
              )}
            </form.Field>
            {products.data === undefined ? (
              <DashboardLoadState error={products.error} onRetry={() => void products.refetch()} />
            ) : null}
            <form.Field name="choices" mode="array">
              {(choices) => (
                <div className="grid gap-4">
                  {choices.state.value.map((_, index) => (
                    <div key={index} className="flex items-end gap-2">
                      <div className="min-w-0 flex-1">
                        <form.Field name={`choices[${index}].skuId`}>
                          {(field) => (
                            <DashboardSelectField
                              id={`modifier-choice-${index}`}
                              label={`Choice ${index + 1}`}
                              value={field.state.value}
                              options={options}
                              message={field.state.meta.errors[0]?.message}
                              onChange={field.handleChange}
                            />
                          )}
                        </form.Field>
                      </div>
                      {choices.state.value.length > 1 ? (
                        <Button size="compact" variant="ghost" onClick={() => choices.removeValue(index)}>
                          Remove
                        </Button>
                      ) : null}
                    </div>
                  ))}
                  <Button
                    size="compact"
                    variant="secondary"
                    className="justify-self-start"
                    onClick={() => choices.pushValue({ skuId: "" })}
                  >
                    Add choice
                  </Button>
                </div>
              )}
            </form.Field>
            {addModifierGroup.error === null ? null : <Alert>{dashboardProblem(addModifierGroup.error)}</Alert>}
            <Button type="submit" size="large" disabled={addModifierGroup.isPending}>
              {addModifierGroup.isPending ? "Please wait…" : "Save"}
            </Button>
          </form>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
