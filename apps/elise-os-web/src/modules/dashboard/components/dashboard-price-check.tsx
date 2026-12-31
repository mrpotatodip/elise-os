import { useForm } from "@tanstack/react-form";
import { useState } from "react";

import type { QuoteQuery } from "@repo/contracts";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";

import { useDashboardProducts } from "../hooks/use-dashboard-catalogue.ts";
import { useDashboardMoney } from "../hooks/use-dashboard-money.ts";
import { useDashboardChannels, useDashboardPriceLists, useDashboardQuote } from "../hooks/use-dashboard-prices.ts";
import { useDashboardCustomerGroups } from "../hooks/use-dashboard-customers.ts";
import { useDashboardStore } from "../hooks/use-dashboard-store.ts";
import { useDashboardStores, useDashboardTenantId } from "../hooks/use-dashboard.ts";
import { DashboardPriceCheckFormSchema, type DashboardPriceCheckForm } from "../schemas/dashboard-price-forms.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { dashboardSkuOptions } from "../utils/dashboard-sku-options.ts";
import { storeLocal, storeMoment } from "../utils/dashboard-time.ts";
import { DashboardBreadcrumb } from "./dashboard-breadcrumb.tsx";
import { DashboardSkuField } from "./dashboard-sku-field.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";
import { DashboardSelectField } from "./dashboard-select-field.tsx";
import { DashboardTextField } from "./dashboard-text-field.tsx";

const anyOf = (rows: readonly { readonly id: string; readonly name: string }[] | undefined) => [
  { value: "", label: "Any" },
  ...(rows ?? []).map((row) => ({ value: row.id, label: row.name })),
];

export function DashboardPriceCheck() {
  const products = useDashboardProducts({ archived: "false" });
  const stores = useDashboardStores(useDashboardTenantId());
  const picked = useDashboardStore();
  const groups = useDashboardCustomerGroups();
  const channels = useDashboardChannels();
  const lists = useDashboardPriceLists();
  const money = useDashboardMoney();
  const [query, setQuery] = useState<QuoteQuery>();
  const quote = useDashboardQuote(query);
  const [openedAt] = useState(() => Date.now());
  const defaults: DashboardPriceCheckForm = {
    skuId: "",
    storeId: picked?.id ?? "",
    soldAt: picked === null ? "" : storeLocal(openedAt, picked.timezone),
    customerGroupId: "",
    channelId: "",
  };
  const form = useForm({
    defaultValues: defaults,
    validators: { onSubmit: DashboardPriceCheckFormSchema },
    onSubmit: ({ value }) => {
      const store = stores.data?.find((each) => each.id === value.storeId);
      if (store === undefined) return;
      setQuery({
        skuId: value.skuId,
        storeId: store.id,
        soldAt: storeMoment(value.soldAt, store.timezone),
        ...(value.customerGroupId !== "" && { customerGroupId: value.customerGroupId }),
        ...(value.channelId !== "" && { channelId: value.channelId }),
      });
    },
  });
  const selects = [
    {
      name: "storeId",
      label: "Store",
      options: [
        { value: "", label: "Pick a store" },
        ...(stores.data ?? []).map((store) => ({ value: store.id, label: store.name })),
      ],
    },
    { name: "customerGroupId", label: "Customer group", options: anyOf(groups.data) },
    { name: "channelId", label: "Channel", options: anyOf(channels.data) },
  ] as const;

  return (
    <>
      <DashboardBreadcrumb parent="Price lists" to="/dashboard/price-lists" current="Price check" />
      <DashboardPageHeader title="Price check" description="What a SKU costs at a store and time." />
      <Card>
        <form
          noValidate
          className="grid gap-5 p-5 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            void form.handleSubmit();
          }}
        >
          {products.data === undefined ? (
            <div className="col-span-full">
              <DashboardLoadState error={products.error} onRetry={() => void products.refetch()} />
            </div>
          ) : null}
          <form.Field name="skuId">
            {(field) => (
              <DashboardSkuField
                id="check-skuId"
                label="SKU"
                value={field.state.value}
                options={dashboardSkuOptions(products.data)}
                message={field.state.meta.errors[0]?.message}
                onChange={field.handleChange}
              />
            )}
          </form.Field>
          {selects.map((select) => (
            <form.Field key={select.name} name={select.name}>
              {(field) => (
                <DashboardSelectField
                  id={`check-${select.name}`}
                  label={select.label}
                  value={field.state.value}
                  options={select.options}
                  message={field.state.meta.errors[0]?.message}
                  onChange={field.handleChange}
                />
              )}
            </form.Field>
          ))}
          <form.Field name="soldAt">
            {(field) => (
              <DashboardTextField
                id="check-sold-at"
                label="Date and time at the store"
                type="datetime-local"
                value={field.state.value}
                message={field.state.meta.errors[0]?.message}
                onChange={field.handleChange}
              />
            )}
          </form.Field>
          <Button type="submit" className="col-span-full justify-self-start">
            Check price
          </Button>
        </form>
        <div aria-live="polite" className="border-t px-5 py-4 text-sm empty:hidden">
          {quote.error !== null ? (
            <Alert variant="destructive">{dashboardProblem(quote.error)}</Alert>
          ) : quote.data ? (
            <p>
              <span className="text-2xl font-semibold tabular-nums">{money(quote.data.unitPrice)}</span>
              <span className="ml-3 text-muted-foreground">
                {lists.data?.find((list) => list.id === quote.data?.priceListId)?.name}, standard price{" "}
                {money(quote.data.standardPrice)}
              </span>
            </p>
          ) : null}
        </div>
      </Card>
    </>
  );
}
