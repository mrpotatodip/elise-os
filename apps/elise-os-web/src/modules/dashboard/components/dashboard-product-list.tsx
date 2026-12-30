import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { Input } from "#/components/ui/input";
import { Select } from "#/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";

import { useDashboardCategories, useDashboardProducts } from "../hooks/use-dashboard-catalogue.ts";
import { useDashboardMay } from "../hooks/use-dashboard.ts";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";
import { DashboardProductDialog } from "./dashboard-product-dialog.tsx";

export function DashboardProductList() {
  const [q, setQ] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [archived, setArchived] = useState<"true" | "false">("false");
  const [adding, setAdding] = useState(false);
  const mayEdit = useDashboardMay("catalogue.manage");
  const categories = useDashboardCategories();
  const products = useDashboardProducts({ q: q.trim(), categoryId: categoryId || undefined, archived });
  const navigate = useNavigate();
  const categoryName = (id: string) => categories.data?.find((category) => category.id === id)?.name ?? "";

  return (
    <>
      <DashboardPageHeader title="Catalogue" description="Products and the SKUs the register sells.">
        <Link to="/dashboard/catalogue/setup" className="text-sm font-medium underline-offset-4 hover:underline">
          Categories and tax classes
        </Link>
        <Link to="/dashboard/catalogue/modifiers" className="text-sm font-medium underline-offset-4 hover:underline">
          Modifiers
        </Link>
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
          <p className="px-5 py-4 text-sm text-muted-foreground">No products found.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>SKUs</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.data.map((product) => (
                <TableRow key={product.id}>
                  <TableCell>
                    <Link
                      to="/dashboard/catalogue/$productId"
                      params={{ productId: product.id }}
                      className="font-medium underline-offset-4 hover:underline"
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
                      {product.skus.some((sku) => sku.noStandardPrice) ? (
                        <Badge variant="warning">
                          No standard price:{" "}
                          {product.skus
                            .filter((sku) => sku.noStandardPrice)
                            .map((sku) => sku.code)
                            .join(", ")}
                        </Badge>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
      {adding ? (
        <DashboardProductDialog
          categories={categories.data ?? []}
          onClose={() => setAdding(false)}
          onSaved={(productId) => void navigate({ to: "/dashboard/catalogue/$productId", params: { productId } })}
        />
      ) : null}
    </>
  );
}
