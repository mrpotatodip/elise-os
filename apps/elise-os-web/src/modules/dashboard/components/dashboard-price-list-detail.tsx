import { useState } from "react";

import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { Input } from "#/components/ui/input";
import { Select } from "#/components/ui/select";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "#/components/ui/table";

import { useDashboardCategories, useDashboardProducts } from "../hooks/use-dashboard-catalogue.ts";
import { useDashboardCustomerGroups } from "../hooks/use-dashboard-customers.ts";
import { useDashboardChannels, useDashboardPriceLists, useDashboardPriceRows } from "../hooks/use-dashboard-prices.ts";
import { useDashboardStandardPrices } from "../hooks/use-dashboard-standard-prices.ts";
import { useDashboardMay } from "../hooks/use-dashboard.ts";
import { listWhen } from "../utils/dashboard-list-when.ts";
import { priceLines } from "../utils/dashboard-price-lines.ts";
import { DashboardBreadcrumb } from "./dashboard-breadcrumb.tsx";
import { DashboardEmpty } from "./dashboard-empty.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";
import { DashboardPriceLine } from "./dashboard-price-line.tsx";
import { DashboardPriceRowDialog } from "./dashboard-price-row-dialog.tsx";

export type DashboardPriceListDetailProps = { readonly priceListId: string };

export function DashboardPriceListDetail({ priceListId }: DashboardPriceListDetailProps) {
  const lists = useDashboardPriceLists();
  const rows = useDashboardPriceRows(priceListId);
  const groups = useDashboardCustomerGroups();
  const channels = useDashboardChannels();
  const products = useDashboardProducts({ archived: "false" });
  const categories = useDashboardCategories();
  const standard = useDashboardStandardPrices();
  const mayEdit = useDashboardMay("price.manage");
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const list = lists.data?.find((each) => each.id === priceListId);
  const compares = list !== undefined && !list.standard;
  const name = list?.name ?? "Price list";

  const categoryOf = new Map(
    (products.data ?? []).flatMap((product) => product.skus.map((sku) => [sku.id, product.categoryId] as const)),
  );
  const sought = q.trim().toLowerCase();
  const lines = priceLines(rows.data ?? []).filter(({ first }) => {
    if (categoryId !== "" && categoryOf.get(first.skuId) !== categoryId) return false;
    return `${first.skuCode} ${first.productName} ${first.variant}`.toLowerCase().includes(sought);
  });

  return (
    <>
      <DashboardBreadcrumb parent="Price lists" to="/dashboard/price-lists" current={name} />
      <DashboardPageHeader
        title={name}
        description={
          list === undefined
            ? undefined
            : `Applies: ${listWhen(list)}. A price is never edited: add a new one from a date.`
        }
      >
        {mayEdit ? <Button onClick={() => setAdding(true)}>Add price</Button> : null}
      </DashboardPageHeader>
      <Card>
        {rows.data === undefined ? (
          <DashboardLoadState error={rows.error} onRetry={() => void rows.refetch()} />
        ) : rows.data.length === 0 ? (
          <DashboardEmpty title="No prices in this list yet." hint="Add a price for a SKU this list should change." />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
              <Select
                density="compact"
                className="w-auto"
                aria-label="Category"
                value={categoryId}
                onChange={(event) => setCategoryId(event.target.value)}
              >
                <option value="">All categories</option>
                {categories.data?.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Select>
              <Input
                type="search"
                density="compact"
                className="w-full sm:w-80"
                aria-label="Search prices"
                placeholder="Product or SKU code"
                value={q}
                onChange={(event) => setQ(event.target.value)}
              />
            </div>
            {lines.length === 0 ? (
              <DashboardEmpty title="No price matches." hint="Try another category or search." />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>SKU</TableHead>
                    <TableHead>Product</TableHead>
                    <TableHead>Group</TableHead>
                    <TableHead>Channel</TableHead>
                    {compares ? <TableHead className="text-right">Standard</TableHead> : null}
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead>Dates</TableHead>
                    <TableHead aria-label="History" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lines.map((line) => (
                    <DashboardPriceLine
                      key={line.key}
                      line={line}
                      group={groups.data?.find((each) => each.id === line.first.customerGroupId)?.name}
                      channel={channels.data?.find((each) => each.id === line.first.channelId)?.name}
                      standard={compares ? (standard.prices?.get(line.first.skuId) ?? null) : undefined}
                    />
                  ))}
                </TableBody>
              </Table>
            )}
          </>
        )}
      </Card>
      {adding ? (
        <DashboardPriceRowDialog
          priceListId={priceListId}
          groups={groups.data ?? []}
          channels={channels.data ?? []}
          onClose={() => setAdding(false)}
        />
      ) : null}
    </>
  );
}
