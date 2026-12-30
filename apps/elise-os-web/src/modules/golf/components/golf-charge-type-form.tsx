import { useForm } from "@tanstack/react-form";

import { SkuChargeTypeBodySchema, type SkuChargeType } from "@repo/contracts";

import { Button } from "#/components/ui/button";
import { DashboardSelectField, dashboardSkuOptions, useDashboardProducts } from "#/modules/dashboard";

import { GolfChargeTypeFormSchema } from "../schemas/golf-charge-type-form.ts";
import { GOLF_CHARGE_LABELS } from "../utils/golf-charge-labels.ts";

const CHARGE_OPTIONS = [
  { value: "", label: "Pick a golf charge" },
  ...Object.entries(GOLF_CHARGE_LABELS).map(([value, label]) => ({ value, label })),
];

export type GolfChargeTypeFormProps = {
  readonly pending: boolean;
  readonly onSet: (mark: SkuChargeType) => void;
};

export function GolfChargeTypeForm({ pending, onSet }: GolfChargeTypeFormProps) {
  const products = useDashboardProducts({ archived: "false" });
  const form = useForm({
    defaultValues: { skuId: "", chargeType: "" },
    validators: { onSubmit: GolfChargeTypeFormSchema },
    onSubmit: ({ value, formApi }) => {
      onSet({ skuId: value.skuId, ...SkuChargeTypeBodySchema.parse({ chargeType: value.chargeType }) });
      formApi.reset();
    },
  });

  return (
    <form
      noValidate
      className="flex flex-wrap items-end gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field name="skuId">
        {(field) => (
          <DashboardSelectField
            id="charge-sku"
            label="SKU"
            options={dashboardSkuOptions(products.data)}
            value={field.state.value}
            message={field.state.meta.errors[0]?.message}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
      <form.Field name="chargeType">
        {(field) => (
          <DashboardSelectField
            id="charge-type"
            label="Golf charge"
            options={CHARGE_OPTIONS}
            value={field.state.value}
            message={field.state.meta.errors[0]?.message}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
      <Button type="submit" size="large" disabled={pending}>
        Set charge
      </Button>
    </form>
  );
}
