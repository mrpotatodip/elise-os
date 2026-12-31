import { useForm } from "@tanstack/react-form";

import { CustomerRuleSchema, type Sku, type TaxClass } from "@repo/contracts";

import { parseAmount } from "#/lib/money";

import { useDashboardCatalogueActions } from "../hooks/use-dashboard-catalogue-actions.ts";
import { useDashboardPriceActions } from "../hooks/use-dashboard-price-actions.ts";
import { useDashboardStandardPrices } from "../hooks/use-dashboard-standard-prices.ts";
import { useDashboardToast } from "../hooks/use-dashboard-toast.ts";
import { useDashboardMay } from "../hooks/use-dashboard.ts";
import { DashboardSkuFormSchema, type DashboardSkuForm } from "../schemas/dashboard-catalogue-forms.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { DashboardCheckboxField } from "./dashboard-checkbox-field.tsx";
import { DashboardFormDialog } from "./dashboard-form-dialog.tsx";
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

const TEXTS = {
  code: "Code (never changes)",
  variant: "Variant (optional)",
  barcode: "Barcode (optional)",
} as const;

const CUSTOMER_RULES = { none: "No customer needed", any: "Needs a customer", person: "Needs a person" } as const;

export function DashboardSkuDialog({ productId, taxClasses, sku, onClose }: DashboardSkuDialogProps) {
  const { addSku, updateSku } = useDashboardCatalogueActions();
  const { addRow } = useDashboardPriceActions();
  const { listId } = useDashboardStandardPrices();
  const mayPrice = useDashboardMay("price.manage");
  const toast = useDashboardToast();
  const saving = addSku.isPending || updateSku.isPending || addRow.isPending;
  const error = addSku.error ?? updateSku.error;
  const asksPrice = sku === undefined && mayPrice && listId !== undefined;
  const defaults: DashboardSkuForm = {
    code: sku?.code ?? "",
    variant: sku?.variant ?? "",
    barcode: sku?.barcode ?? "",
    taxClassId: sku?.taxClassId ?? (taxClasses.length === 1 ? (taxClasses[0]?.id ?? "") : ""),
    discountable: sku?.discountable ?? true,
    soldAlone: sku?.soldAlone ?? true,
    openPrice: sku?.openPrice ?? false,
    customerRule: sku?.customerRule ?? "none",
    price: "",
  };
  // -----
  // The SKU stands once saved, so a price that then fails is said, not undone:
  // the SKU shows "No price" with a button to set it.
  // -----
  const priced = async (skuId: string, price: number) => {
    if (listId === undefined) return;
    const effectiveFrom = new Date().toLocaleDateString("en-CA");
    const body = { skuId, price, effectiveFrom, customerGroupId: null, channelId: null };
    try {
      await addRow.mutateAsync({ listId, body });
      toast("SKU and price added");
    } catch (failure) {
      const why = failure instanceof Error ? dashboardProblem(failure) : "Try again.";
      toast(`SKU added without its price. ${why}`);
    }
  };
  const form = useForm({
    defaultValues: defaults,
    validators: { onSubmit: DashboardSkuFormSchema },
    onSubmit: ({ value }) => {
      const { code, customerRule, barcode, price, ...rest } = value;
      const shared = { ...rest, barcode: barcode.trim() || null };
      if (sku !== undefined) {
        updateSku.mutate({ skuId: sku.id, body: shared }, { onSuccess: onClose });
        return;
      }
      const amount = asksPrice ? parseAmount(price) : null;
      addSku.mutate(
        { productId, body: { ...shared, code, customerRule, unitCost: null } },
        {
          onSuccess: async (added) => {
            if (amount !== null) await priced(added.id, amount);
            onClose();
          },
        },
      );
    },
  });
  return (
    <DashboardFormDialog
      title={sku === undefined ? "Add SKU" : `Edit ${sku.code}`}
      action={sku === undefined ? "Add SKU" : "Save changes"}
      pending={saving}
      error={error}
      onSubmit={() => void form.handleSubmit()}
      onClose={onClose}
    >
      {(["code", "variant"] as const).map((name) => (
        <form.Field key={name} name={name}>
          {(field) => (
            <DashboardTextField
              id={`sku-${name}`}
              label={TEXTS[name]}
              value={field.state.value}
              disabled={name === "code" && sku !== undefined}
              message={field.state.meta.errors[0]?.message}
              onChange={field.handleChange}
            />
          )}
        </form.Field>
      ))}
      {asksPrice ? (
        <form.Field name="price">
          {(field) => (
            <DashboardTextField
              id="sku-price"
              label="Price on the Standard list, such as 150.00 (optional)"
              value={field.state.value}
              message={field.state.meta.errors[0]?.message}
              onChange={field.handleChange}
            />
          )}
        </form.Field>
      ) : null}
      <form.Field name="barcode">
        {(field) => (
          <DashboardTextField
            id="sku-barcode"
            label={TEXTS.barcode}
            value={field.state.value}
            message={field.state.meta.errors[0]?.message}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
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
            <DashboardCheckboxField
              id={`sku-${flag.name}`}
              label={flag.label}
              checked={field.state.value}
              onChange={field.handleChange}
            />
          )}
        </form.Field>
      ))}
    </DashboardFormDialog>
  );
}
