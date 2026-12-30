import { useForm } from "@tanstack/react-form";

import type { Channel, CustomerGroup } from "@repo/contracts";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from "#/components/ui/dialog";
import { parseAmount } from "#/lib/money";

import { useDashboardProducts } from "../hooks/use-dashboard-catalogue.ts";
import { useDashboardPriceActions } from "../hooks/use-dashboard-price-actions.ts";
import { DashboardPriceRowFormSchema, type DashboardPriceRowForm } from "../schemas/dashboard-price-forms.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { dashboardSkuOptions } from "../utils/dashboard-sku-options.ts";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardSelectField } from "./dashboard-select-field.tsx";
import { DashboardTextField } from "./dashboard-text-field.tsx";

export type DashboardPriceRowDialogProps = {
  readonly priceListId: string;
  readonly groups: readonly CustomerGroup[];
  readonly channels: readonly Channel[];
  readonly onClose: () => void;
};

const EMPTY: DashboardPriceRowForm = { skuId: "", price: "", effectiveFrom: "", customerGroupId: "", channelId: "" };

export function DashboardPriceRowDialog({ priceListId, groups, channels, onClose }: DashboardPriceRowDialogProps) {
  const { addRow } = useDashboardPriceActions();
  const products = useDashboardProducts({ archived: "false" });
  const form = useForm({
    defaultValues: EMPTY,
    validators: { onSubmit: DashboardPriceRowFormSchema },
    onSubmit: ({ value }) => {
      const price = parseAmount(value.price);
      if (price === null) return;
      const body = {
        ...value,
        price,
        customerGroupId: value.customerGroupId || null,
        channelId: value.channelId || null,
      };
      addRow.mutate({ listId: priceListId, body }, { onSuccess: onClose });
    },
  });
  const selects = [
    { name: "skuId", label: "SKU", options: dashboardSkuOptions(products.data) },
    {
      name: "customerGroupId",
      label: "Customer group",
      options: [{ value: "", label: "Any" }, ...groups.map((group) => ({ value: group.id, label: group.name }))],
    },
    {
      name: "channelId",
      label: "Channel",
      options: [
        { value: "", label: "Any" },
        ...channels.map((channel) => ({ value: channel.id, label: channel.name })),
      ],
    },
  ] as const;
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add price</DialogTitle>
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
            {products.data === undefined ? (
              <DashboardLoadState error={products.error} onRetry={() => void products.refetch()} />
            ) : null}
            {selects.map((select) => (
              <form.Field key={select.name} name={select.name}>
                {(field) => (
                  <DashboardSelectField
                    id={`row-${select.name}`}
                    label={select.label}
                    value={field.state.value}
                    options={select.options}
                    message={field.state.meta.errors[0]?.message}
                    onChange={field.handleChange}
                  />
                )}
              </form.Field>
            ))}
            {(["price", "effectiveFrom"] as const).map((name) => (
              <form.Field key={name} name={name}>
                {(field) => (
                  <DashboardTextField
                    id={`row-${name}`}
                    label={name === "price" ? "Price" : "From date"}
                    type={name === "price" ? "text" : "date"}
                    value={field.state.value}
                    message={field.state.meta.errors[0]?.message}
                    onChange={field.handleChange}
                  />
                )}
              </form.Field>
            ))}
            {addRow.error === null ? null : <Alert>{dashboardProblem(addRow.error)}</Alert>}
            <Button type="submit" size="large" disabled={addRow.isPending}>
              {addRow.isPending ? "Please wait…" : "Save"}
            </Button>
          </form>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
