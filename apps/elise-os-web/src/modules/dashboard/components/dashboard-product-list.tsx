import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import type { ProductListItem } from "@repo/contracts";

import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { Input } from "#/components/ui/input";
import { Select } from "#/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";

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
  const money = useDashboardMoney();
  const navigate = useNavigate();
  const categoryName = (id: string) => categories.data?.find((category) => category.id === id)?.name ?? "";

  const priceCell = (product: ProductListItem) => {
    const live = product.skus.filter((sku) => !sku.archived);
    const known = live.flatMap((sku) => prices?.get(sku.id) ?? []);
    const unpriced = live.filter((sku) => sku.noStandardPrice);
    const [first] = unpriced;
    return (
      <span className="inline-flex items-center justify-end gap-2">
        {priceRange(known, money)}
        {first === undefined ? null : (
          <>
            <Badge variant="warning">No price</Badge>
            {mayPrice && listId !== undefined ? (
              <Button size="compact" variant="secondary" className="relative z-10" onClick={() => setPricing(first.id)}>
                Set price
              </Button>
            ) : null}
          </>
        )}
        {first === undefined && known.length === 0 ? "—" : null}
      </span>
    );
  };

  return (
    <>
      <DashboardPageHeader title="Catalogue" description="Products and the SKUs the register sells.">
        <DashboardPageLink to="/dashboard/catalogue/setup">Categories and tax classes</DashboardPageLink>
        <DashboardPageLink to="/dashboard/catalogue/modifiers">Modifiers</DashboardPageLink>
        {mayEdit ? (
          <Button size="compact" onClick={() => setAdding(true)}>
            Add product
          </Button>
        ) : null}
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
          <DashboardEmpty title="No products found." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>SKUs</TableHead>
                <TableHead className="text-right">Price</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.data.map((product) => (
                <TableRow key={product.id} className="relative">
                  <TableCell>
                    <Link
                      to="/dashboard/catalogue/$productId"
                      params={{ productId: product.id }}
                      className="font-medium underline-offset-4 after:absolute after:inset-0 hover:underline"
                    >
                      {product.name}
                    </Link>
                  </TableCell>
                  <TableCell>{categoryName(product.categoryId)}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1.5">
                      {product.skus.map((sku) => (
                        <Badge key={sku.id} variant={sku.archived ? "outline" : "neutral"}>
                          {sku.code}
                          {sku.archived ? " (archived)" : ""}
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right tabular-nums">{priceCell(product)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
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
