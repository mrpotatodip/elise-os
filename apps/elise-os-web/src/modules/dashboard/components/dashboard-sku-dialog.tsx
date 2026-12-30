import { useForm } from "@tanstack/react-form";

import { CustomerRuleSchema, type Sku, type TaxClass } from "@repo/contracts";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Checkbox } from "#/components/ui/checkbox";
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from "#/components/ui/dialog";

import { useDashboardCatalogueActions } from "../hooks/use-dashboard-catalogue-actions.ts";
import { DashboardSkuFormSchema, type DashboardSkuForm } from "../schemas/dashboard-catalogue-forms.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { DashboardSelectField } from "./dashboard-select-field.tsx";
import { DashboardTextField } from "./dashboard-text-field.tsx";

export type DashboardSkuDialogProps = {
  readonly productId: string;
  readonly taxClasses: readonly TaxClass[];
  readonly sku?: Sku;
  readonly onClose: () => void;
};

const FLAGS = [
  { name: "discountable", label: "Discountable" },
  { name: "soldAlone", label: "Sold on its own" },
  { name: "openPrice", label: "Price typed at the till" },
] as const;

const CUSTOMER_RULES = { none: "No customer needed", any: "Needs a customer", person: "Needs a person" } as const;

export function DashboardSkuDialog({ productId, taxClasses, sku, onClose }: DashboardSkuDialogProps) {
  const { addSku, updateSku } = useDashboardCatalogueActions();
  const saving = addSku.isPending || updateSku.isPending;
  const error = addSku.error ?? updateSku.error;
  const defaults: DashboardSkuForm = {
    code: sku?.code ?? "",
    variant: sku?.variant ?? "",
    barcode: sku?.barcode ?? "",
    taxClassId: sku?.taxClassId ?? "",
    discountable: sku?.discountable ?? true,
    soldAlone: sku?.soldAlone ?? true,
    openPrice: sku?.openPrice ?? false,
    customerRule: sku?.customerRule ?? "none",
  };
  const form = useForm({
    defaultValues: defaults,
    validators: { onSubmit: DashboardSkuFormSchema },
    onSubmit: ({ value }) => {
      const { code, customerRule, barcode, ...rest } = value;
      const shared = { ...rest, barcode: barcode.trim() || null };
      if (sku === undefined) {
        const body = { ...shared, code, customerRule, unitCost: null };
        addSku.mutate({ productId, body }, { onSuccess: onClose });
      } else updateSku.mutate({ skuId: sku.id, body: shared }, { onSuccess: onClose });
    },
  });
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{sku === undefined ? "Add SKU" : "Edit SKU"}</DialogTitle>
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
            {(["code", "variant", "barcode"] as const).map((name) => (
              <form.Field key={name} name={name}>
                {(field) => (
                  <DashboardTextField
                    id={`sku-${name}`}
                    label={{ code: "Code (never changes)", variant: "Variant", barcode: "Barcode" }[name]}
                    value={field.state.value}
                    disabled={name === "code" && sku !== undefined}
                    message={field.state.meta.errors[0]?.message}
                    onChange={field.handleChange}
                  />
                )}
              </form.Field>
            ))}
            <form.Field name="taxClassId">
              {(field) => (
                <DashboardSelectField
                  id="sku-tax-class"
                  label="Tax class"
                  value={field.state.value}
                  options={[
                    { value: "", label: "Pick a tax class" },
                    ...taxClasses.map((taxClass) => ({ value: taxClass.id, label: taxClass.name })),
                  ]}
                  message={field.state.meta.errors[0]?.message}
                  onChange={field.handleChange}
                />
              )}
            </form.Field>
            {sku === undefined ? (
              <form.Field name="customerRule">
                {(field) => (
                  <DashboardSelectField
                    id="sku-customer-rule"
                    label="Customer rule"
                    value={field.state.value}
                    options={CustomerRuleSchema.options.map((rule) => ({ value: rule, label: CUSTOMER_RULES[rule] }))}
                    onChange={(value) => field.handleChange(CustomerRuleSchema.parse(value))}
                  />
                )}
              </form.Field>
            ) : null}
            {FLAGS.map((flag) => (
              <form.Field key={flag.name} name={flag.name}>
                {(field) => (
                  <label htmlFor={`sku-${flag.name}`} className="flex items-start gap-3 text-sm">
                    <Checkbox
                      id={`sku-${flag.name}`}
                      checked={field.state.value}
                      onCheckedChange={(checked) => field.handleChange(checked)}
                    />
                    {flag.label}
                  </label>
                )}
              </form.Field>
            ))}
            {error === null ? null : <Alert>{dashboardProblem(error)}</Alert>}
            <Button type="submit" size="large" disabled={saving}>
              {saving ? "Please wait…" : "Save"}
            </Button>
          </form>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
