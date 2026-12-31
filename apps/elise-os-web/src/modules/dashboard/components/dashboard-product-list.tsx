import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import type { ProductListItem } from "@repo/contracts";

import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { Input } from "#/components/ui/input";
import { Select } from "#/components/ui/select";
import { DataTable } from "#/components/ui/data-table";
import { dataTableColumns } from "#/lib/data-table";

import { useDashboardCategories, useDashboardProducts } from "../hooks/use-dashboard-catalogue.ts";
import { useDashboardMoney } from "../hooks/use-dashboard-money.ts";
import { useDashboardCustomerGroups } from "../hooks/use-dashboard-customers.ts";
import { useDashboardChannels } from "../hooks/use-dashboard-prices.ts";
import { useDashboardStandardPrices } from "../hooks/use-dashboard-standard-prices.ts";
import { useDashboardMay } from "../hooks/use-dashboard.ts";
import { priceRange } from "../utils/dashboard-price-range.ts";
import { DashboardEmpty } from "./dashboard-empty.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";
import { DashboardPageLink } from "./dashboard-page-link.tsx";
import { DashboardPriceRowDialog } from "./dashboard-price-row-dialog.tsx";
import { DashboardProductDialog } from "./dashboard-product-dialog.tsx";

type ProductRow = {
  readonly product: ProductListItem;
  readonly category: string;
  readonly prices: readonly number[];
  readonly onPrice: ((skuId: string) => void) | undefined;
};

function ProductPrice({ product, prices, onPrice }: ProductRow) {
  const money = useDashboardMoney();
  const unpriced = product.skus.find((sku) => !sku.archived && sku.noStandardPrice);
  return (
    <span className="inline-flex items-center justify-end gap-2">
      {priceRange(prices, money)}
      {unpriced === undefined ? null : (
        <>
          <Badge variant="warning">No price</Badge>
          {onPrice === undefined ? null : (
            <Button variant="outline" className="relative z-10" onClick={() => onPrice(unpriced.id)}>
              Set price
            </Button>
          )}
        </>
      )}
      {unpriced === undefined && prices.length === 0 ? "—" : null}
    </span>
  );
}

const column = dataTableColumns<ProductRow>();
const COLUMNS = column.columns([
  column.display({
    id: "name",
    header: "Product",
    cell: ({ row }) => (
      <Link
        to="/dashboard/catalogue/$productId"
        params={{ productId: row.original.product.id }}
        className="font-medium underline-offset-4 after:absolute after:inset-0 hover:underline"
      >
        {row.original.product.name}
      </Link>
    ),
  }),
  column.display({ id: "category", header: "Category", cell: ({ row }) => row.original.category }),
  column.display({
    id: "skus",
    header: "SKUs",
    cell: ({ row }) => (
      <div className="flex flex-wrap gap-1.5">
        {row.original.product.skus.map((sku) => (
          <Badge key={sku.id} variant={sku.archived ? "outline" : "neutral"}>
            {sku.code}
            {sku.archived ? " (archived)" : ""}
          </Badge>
        ))}
      </div>
    ),
  }),
  column.display({
    id: "price",
    header: "Price",
    meta: { head: "text-right", cell: "whitespace-nowrap text-right tabular-nums" },
    cell: ({ row }) => <ProductPrice {...row.original} />,
  }),
]);

export function DashboardProductList() {
  const [q, setQ] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [archived, setArchived] = useState<"true" | "false">("false");
  const [adding, setAdding] = useState(false);
  const [pricing, setPricing] = useState<string>();
  const mayEdit = useDashboardMay("catalogue.manage");
  const mayPrice = useDashboardMay("price.manage");
  const categories = useDashboardCategories();
  const products = useDashboardProducts({ q: q.trim(), categoryId: categoryId || undefined, archived });
  const { listId, prices } = useDashboardStandardPrices();
  const groups = useDashboardCustomerGroups();
  const channels = useDashboardChannels();
  const navigate = useNavigate();
  const categoryName = (id: string) => categories.data?.find((category) => category.id === id)?.name ?? "";

  return (
    <>
      <DashboardPageHeader title="Catalogue" description="Products and the SKUs the register sells.">
        <DashboardPageLink to="/dashboard/catalogue/setup">Categories and tax classes</DashboardPageLink>
        <DashboardPageLink to="/dashboard/catalogue/modifiers">Modifiers</DashboardPageLink>
        {mayEdit ? <Button onClick={() => setAdding(true)}>Add product</Button> : null}
      </DashboardPageHeader>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
          <div className="flex flex-wrap items-center gap-3">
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
            <Select
              density="compact"
              className="w-auto"
              aria-label="Status"
              value={archived}
              onChange={(event) => setArchived(event.target.value === "true" ? "true" : "false")}
            >
              <option value="false">Active</option>
              <option value="true">Archived</option>
            </Select>
          </div>
          <Input
            type="search"
            density="compact"
            className="w-full sm:w-80"
            aria-label="Search products"
            placeholder="Name, SKU code or barcode"
            value={q}
            onChange={(event) => setQ(event.target.value)}
          />
        </div>
        {products.data !== undefined && products.error !== null ? (
          <DashboardLoadState error={products.error} onRetry={() => void products.refetch()} />
        ) : null}
        {products.data === undefined ? (
          <DashboardLoadState error={products.error} onRetry={() => void products.refetch()} />
        ) : products.data.length === 0 ? (
          <DashboardEmpty title="No products found." hint="Change the filters or the search, or add a product." />
        ) : (
          <DataTable
            columns={COLUMNS}
            data={products.data.map((product) => ({
              product,
              category: categoryName(product.categoryId),
              prices: product.skus.filter((sku) => !sku.archived).flatMap((sku) => prices?.get(sku.id) ?? []),
              onPrice: mayPrice && listId !== undefined ? setPricing : undefined,
            }))}
            rowId={(row) => row.product.id}
            rowClassName={() => "relative"}
          />
        )}
      </Card>
      {pricing === undefined || listId === undefined ? null : (
        <DashboardPriceRowDialog
          priceListId={listId}
          skuId={pricing}
          groups={groups.data ?? []}
          channels={channels.data ?? []}
          onClose={() => setPricing(undefined)}
        />
      )}
      {adding ? (
        <DashboardProductDialog
          categories={categories.data ?? []}
          onClose={() => setAdding(false)}
          onSaved={(productId) =>
            void navigate({
              to: "/dashboard/catalogue/$productId",
              params: { productId },
              search: { add: "sku" },
            })
          }
        />
      ) : null}
    </>
  );
}
