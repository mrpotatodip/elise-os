import { useForm } from "@tanstack/react-form";

import { BundlePricingSchema } from "@repo/contracts";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { DialogBody, DialogFooter } from "#/components/ui/dialog";

import { useDashboardCatalogueActions } from "../hooks/use-dashboard-catalogue-actions.ts";
import { useDashboardProducts } from "../hooks/use-dashboard-catalogue.ts";
import {
  DashboardBundleFormSchema,
  type DashboardBundleForm as BundleForm,
} from "../schemas/dashboard-catalogue-forms.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { dashboardSkuOptions } from "../utils/dashboard-sku-options.ts";
import { DashboardCheckboxField } from "./dashboard-checkbox-field.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardSelectField } from "./dashboard-select-field.tsx";
import { DashboardTextField } from "./dashboard-text-field.tsx";

export type DashboardBundleFormProps = { readonly skuId: string; readonly onCancel: () => void };

const NEW_COMPONENT = { skuId: "", quantity: "1", pricing: "share" } as const;
const EMPTY: BundleForm = { allOrNothing: false, components: [NEW_COMPONENT] };
const PRICING = [
  { value: "share", label: "Share of the rest" },
  { value: "fixed", label: "At its own price" },
];

// -----
// The form replaces the dialog's loading state, after the dialog has placed its
// focus, so it puts focus on its own first field.
// -----
const focusFirstField = (form: HTMLFormElement | null) =>
  form?.querySelector<HTMLElement>('[role="combobox"]')?.focus();

export function DashboardBundleForm({ skuId, onCancel }: DashboardBundleFormProps) {
  const { addBundle } = useDashboardCatalogueActions();
  const products = useDashboardProducts({ archived: "false" });
  const options = dashboardSkuOptions(products.data).filter((option) => option.value !== skuId);
  const form = useForm({
    defaultValues: EMPTY,
    validators: { onSubmit: DashboardBundleFormSchema },
    onSubmit: ({ value }) => {
      const components = value.components.map((component) => ({
        ...component,
        quantity: Number(component.quantity),
      }));
      addBundle.mutate({ skuId, body: { allOrNothing: value.allOrNothing, components } });
    },
  });
  return (
    <form
      ref={focusFirstField}
      noValidate
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <DialogBody className="grid content-start gap-5">
        <p className="text-sm text-muted-foreground">
          Components never change once saved. This SKU sells at its own price, which needs a standard price, as its
          parts do.
        </p>
        {products.data === undefined ? (
          <DashboardLoadState error={products.error} onRetry={() => void products.refetch()} />
        ) : null}
        <form.Field name="components" mode="array">
          {(components) => (
            <div className="grid gap-4">
              {components.state.value.map((_, index) => (
                <div key={index} className="grid gap-3 border-b pb-4 sm:grid-cols-[1fr_5rem_11rem]">
                  <form.Field name={`components[${index}].skuId`}>
                    {(field) => (
                      <DashboardSelectField
                        id={`component-${index}-sku`}
                        label={`Component ${index + 1}`}
                        value={field.state.value}
                        options={options}
                        message={field.state.meta.errors[0]?.message}
                        onChange={field.handleChange}
                      />
                    )}
                  </form.Field>
                  <form.Field name={`components[${index}].quantity`}>
                    {(field) => (
                      <DashboardTextField
                        id={`component-${index}-quantity`}
                        label="Quantity"
                        value={field.state.value}
                        message={field.state.meta.errors[0]?.message}
                        onChange={field.handleChange}
                      />
                    )}
                  </form.Field>
                  <form.Field name={`components[${index}].pricing`}>
                    {(field) => (
                      <DashboardSelectField
                        id={`component-${index}-pricing`}
                        label="Priced"
                        value={field.state.value}
                        options={PRICING}
                        onChange={(value) => field.handleChange(BundlePricingSchema.parse(value))}
                      />
                    )}
                  </form.Field>
                  {components.state.value.length > 1 ? (
                    <Button
                      variant="ghost"
                      className="justify-self-start"
                      onClick={() => components.removeValue(index)}
                    >
                      Remove
                    </Button>
                  ) : null}
                </div>
              ))}
              <Button
                variant="outline"
                className="justify-self-start"
                onClick={() => components.pushValue(NEW_COMPONENT)}
              >
                Add component
              </Button>
            </div>
          )}
        </form.Field>
        <form.Field name="allOrNothing">
          {(field) => (
            <DashboardCheckboxField
              id="bundle-all-or-nothing"
              label="Only the whole bundle can be credited"
              checked={field.state.value}
              onChange={field.handleChange}
            />
          )}
        </form.Field>
        {addBundle.error === null ? null : <Alert variant="destructive">{dashboardProblem(addBundle.error)}</Alert>}
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={addBundle.isPending}>
          {addBundle.isPending ? "Please wait…" : "Save bundle for good"}
        </Button>
      </DialogFooter>
    </form>
  );
}
