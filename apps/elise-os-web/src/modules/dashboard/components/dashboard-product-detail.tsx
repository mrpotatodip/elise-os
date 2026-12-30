import { Link } from "@tanstack/react-router";
import { useState } from "react";

import type { Sku } from "@repo/contracts";

import { Alert } from "#/components/ui/alert";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";

import { useDashboardCatalogueActions } from "../hooks/use-dashboard-catalogue-actions.ts";
import {
  useDashboardCategories,
  useDashboardProduct,
  useDashboardTaxClasses,
} from "../hooks/use-dashboard-catalogue.ts";
import { useDashboardMay } from "../hooks/use-dashboard.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { DashboardBundleDialog } from "./dashboard-bundle-dialog.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";
import { DashboardProductDialog } from "./dashboard-product-dialog.tsx";
import { DashboardProductModifiers } from "./dashboard-product-modifiers.tsx";
import { DashboardSkuDialog } from "./dashboard-sku-dialog.tsx";

export type DashboardProductDetailProps = { readonly productId: string };

export function DashboardProductDetail({ productId }: DashboardProductDetailProps) {
  const product = useDashboardProduct(productId);
  const categories = useDashboardCategories();
  const taxClasses = useDashboardTaxClasses();
  const mayEdit = useDashboardMay("catalogue.manage");
  const { updateProduct, updateSku } = useDashboardCatalogueActions();
  const [editing, setEditing] = useState(false);
  const [skuOpen, setSkuOpen] = useState<Sku | "new">();
  const [bundleOpen, setBundleOpen] = useState<Sku>();

  if (product.data === undefined) {
    return <DashboardLoadState error={product.error} onRetry={() => void product.refetch()} />;
  }
  const { id, name, categoryId, skus } = product.data;
  const archived = product.data.archived === true;
  const error = updateProduct.error ?? updateSku.error;
  const category = categories.data?.find((each) => each.id === categoryId)?.name ?? "";

  return (
    <>
      <Link to="/dashboard/catalogue" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
        Back to the catalogue
      </Link>
      <DashboardPageHeader title={name} description={category}>
        {archived ? <Badge variant="warning">Archived</Badge> : null}
        {mayEdit ? (
          <>
            <Button size="compact" variant="secondary" onClick={() => setEditing(true)}>
              Edit
            </Button>
            <Button
              size="compact"
              variant="secondary"
              disabled={updateProduct.isPending}
              onClick={() => updateProduct.mutate({ productId: id, body: { archived: !archived } })}
            >
              {archived ? "Unarchive" : "Archive"}
            </Button>
            <Button size="compact" onClick={() => setSkuOpen("new")}>
              Add SKU
            </Button>
          </>
        ) : null}
      </DashboardPageHeader>
      {error === null ? null : <Alert>{dashboardProblem(error)}</Alert>}
      <Card>
        {skus.length === 0 ? (
          <p className="px-5 py-4 text-sm text-muted-foreground">No SKUs yet. The register sells SKUs.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Variant</TableHead>
                <TableHead>Barcode</TableHead>
                <TableHead>Tax class</TableHead>
                <TableHead>Flags</TableHead>
                <TableHead aria-label="Actions" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {skus.map((sku) => (
                <TableRow key={sku.id}>
                  <TableCell className="font-medium">{sku.code}</TableCell>
                  <TableCell>{sku.variant}</TableCell>
                  <TableCell>{sku.barcode}</TableCell>
                  <TableCell>{taxClasses.data?.find((each) => each.id === sku.taxClassId)?.name}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1.5">
                      {sku.archived ? <Badge variant="warning">Archived</Badge> : null}
                      {sku.discountable ? null : <Badge>No discount</Badge>}
                      {sku.soldAlone ? null : <Badge>Add-on only</Badge>}
                      {sku.openPrice ? <Badge>Open price</Badge> : null}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <Button size="compact" variant="ghost" onClick={() => setBundleOpen(sku)}>
                        Bundle
                      </Button>
                      {mayEdit ? (
                        <>
                          <Button size="compact" variant="ghost" onClick={() => setSkuOpen(sku)}>
                            Edit
                          </Button>
                          <Button
                            size="compact"
                            variant="ghost"
                            disabled={updateSku.isPending}
                            onClick={() => updateSku.mutate({ skuId: sku.id, body: { archived: !sku.archived } })}
                          >
                            {sku.archived ? "Unarchive" : "Archive"}
                          </Button>
                        </>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
      <DashboardProductModifiers productId={id} offeredIds={product.data.modifierGroupIds} />
      {bundleOpen === undefined ? null : (
        <DashboardBundleDialog sku={bundleOpen} onClose={() => setBundleOpen(undefined)} />
      )}
      {editing ? (
        <DashboardProductDialog
          categories={categories.data ?? []}
          product={{ id, name, categoryId }}
          onClose={() => setEditing(false)}
        />
      ) : null}
      {skuOpen === undefined ? null : (
        <DashboardSkuDialog
          productId={id}
          taxClasses={taxClasses.data ?? []}
          {...(skuOpen === "new" ? {} : { sku: skuOpen })}
          onClose={() => setSkuOpen(undefined)}
        />
      )}
    </>
  );
}
