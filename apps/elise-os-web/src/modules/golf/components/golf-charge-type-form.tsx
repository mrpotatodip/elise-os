import { useForm } from "@tanstack/react-form";

import { SkuChargeTypeBodySchema, type SkuChargeType } from "@repo/contracts";

import {
  DashboardFormDialog,
  DashboardSelectField,
  dashboardSkuOptions,
  useDashboardProducts,
} from "#/modules/dashboard";

import { GolfChargeTypeFormSchema } from "../schemas/golf-charge-type-form.ts";
import { GOLF_CHARGE_LABELS } from "../utils/golf-charge-labels.ts";

const CHARGE_OPTIONS = [
  { value: "", label: "Pick a golf charge" },
  ...Object.entries(GOLF_CHARGE_LABELS).map(([value, label]) => ({ value, label })),
];

export type GolfChargeTypeFormProps = {
  readonly chargeType?: keyof typeof GOLF_CHARGE_LABELS;
  readonly pending: boolean;
  readonly error: Error | null;
  readonly onSet: (mark: SkuChargeType) => void;
  readonly onClose: () => void;
};

export function GolfChargeTypeForm({
  chargeType = undefined,
  pending,
  error,
  onSet,
  onClose,
}: GolfChargeTypeFormProps) {
  const products = useDashboardProducts({ archived: "false" });
  const form = useForm({
    defaultValues: { skuId: "", chargeType: chargeType ?? "" },
    validators: { onSubmit: GolfChargeTypeFormSchema },
    onSubmit: ({ value }) =>
      onSet({ skuId: value.skuId, ...SkuChargeTypeBodySchema.parse({ chargeType: value.chargeType }) }),
  });

  return (
    <DashboardFormDialog
      title="Set golf charge"
      description="The SKU is then added to rounds as this charge."
      action="Set charge"
      pending={pending}
      error={error}
      onSubmit={() => void form.handleSubmit()}
      onClose={onClose}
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
    </DashboardFormDialog>
  );
}
