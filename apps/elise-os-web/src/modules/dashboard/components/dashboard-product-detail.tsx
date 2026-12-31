import { useState } from "react";

import type { Product, Sku } from "@repo/contracts";

import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { Menu } from "#/components/ui/menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";

import { useDashboardCatalogueActions } from "../hooks/use-dashboard-catalogue-actions.ts";
import {
  useDashboardCategories,
  useDashboardProduct,
  useDashboardTaxClasses,
} from "../hooks/use-dashboard-catalogue.ts";
import { useDashboardCustomerGroups } from "../hooks/use-dashboard-customers.ts";
import { useDashboardMoney } from "../hooks/use-dashboard-money.ts";
import { useDashboardChannels } from "../hooks/use-dashboard-prices.ts";
import { useDashboardStandardPrices } from "../hooks/use-dashboard-standard-prices.ts";
import { useDashboardToast } from "../hooks/use-dashboard-toast.ts";
import { useDashboardMay } from "../hooks/use-dashboard.ts";
import { DashboardBreadcrumb } from "./dashboard-breadcrumb.tsx";
import { DashboardBundleDialog } from "./dashboard-bundle-dialog.tsx";
import { DashboardConfirmDialog } from "./dashboard-confirm-dialog.tsx";
import { DashboardEmpty } from "./dashboard-empty.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";
import { DashboardPriceRowDialog } from "./dashboard-price-row-dialog.tsx";
import { DashboardProductDialog } from "./dashboard-product-dialog.tsx";
import { DashboardProductModifiers } from "./dashboard-product-modifiers.tsx";
import { DashboardSkuDialog } from "./dashboard-sku-dialog.tsx";

export type DashboardProductDetailProps = {
  readonly productId: string;
  // -----
  // A product just made opens Add SKU: it has nothing to sell yet.
  // -----
  readonly addingSku?: boolean | undefined;
  readonly onAddingSkuDone?: (() => void) | undefined;
};

export function DashboardProductDetail({ productId, addingSku, onAddingSkuDone }: DashboardProductDetailProps) {
  const product = useDashboardProduct(productId);
  if (product.data === undefined) {
    return <DashboardLoadState error={product.error} onRetry={() => void product.refetch()} />;
  }
  return <Loaded product={product.data} addingSku={addingSku} onAddingSkuDone={onAddingSkuDone} />;
}

type LoadedProps = Omit<DashboardProductDetailProps, "productId"> & { readonly product: Product };

function Loaded({ product, addingSku = false, onAddingSkuDone }: LoadedProps) {
  const { id, name, categoryId, skus } = product;
  const archived = product.archived === true;
  const categories = useDashboardCategories();
  const taxClasses = useDashboardTaxClasses();
  const mayEdit = useDashboardMay("catalogue.manage");
  const mayPrice = useDashboardMay("price.manage");
  const { updateProduct, updateSku } = useDashboardCatalogueActions();
  const { listId, prices } = useDashboardStandardPrices();
  const groups = useDashboardCustomerGroups();
  const channels = useDashboardChannels();
  const money = useDashboardMoney();
  const toast = useDashboardToast();
  const [editing, setEditing] = useState(false);
  const [skuOpen, setSkuOpen] = useState<Sku | "new" | undefined>(addingSku && mayEdit ? "new" : undefined);
  const [bundleOpen, setBundleOpen] = useState<Sku>();
  const [pricing, setPricing] = useState<Sku>();
  const [archiving, setArchiving] = useState<Sku | "product">();
  const category = categories.data?.find((each) => each.id === categoryId)?.name ?? "";
  const hasBarcode = skus.some((sku) => sku.barcode !== null);
  const hasFlags = skus.some((sku) => sku.archived || !sku.discountable || !sku.soldAlone || sku.openPrice);

  const setProductArchived = (next: boolean, undoable: boolean) =>
    updateProduct.mutate(
      { productId: id, body: { archived: next } },
      {
        onSuccess: () => {
          setArchiving(undefined);
          toast(
            next ? `${name} archived` : `${name} restored`,
            undoable ? () => setProductArchived(!next, false) : undefined,
          );
        },
      },
    );
  const setSkuArchived = (sku: Sku, next: boolean, undoable: boolean) =>
    updateSku.mutate(
      { skuId: sku.id, body: { archived: next } },
      {
        onSuccess: () => {
          setArchiving(undefined);
          toast(
            next ? `${sku.code} archived` : `${sku.code} restored`,
            undoable ? () => setSkuArchived(sku, !next, false) : undefined,
          );
        },
      },
    );
  const actionsFor = (sku: Sku) => [
    { label: "Bundle", onSelect: () => setBundleOpen(sku) },
    ...(mayPrice && listId !== undefined ? [{ label: "Set price", onSelect: () => setPricing(sku) }] : []),
    ...(mayEdit
      ? [
          sku.archived
            ? { label: "Unarchive", onSelect: () => setSkuArchived(sku, false, false) }
            : { label: "Archive", destructive: true, onSelect: () => setArchiving(sku) },
        ]
      : []),
  ];

  return (
    <>
      <DashboardBreadcrumb parent="Catalogue" to="/dashboard/catalogue" current={name} />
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
              onClick={() => (archived ? setProductArchived(false, false) : setArchiving("product"))}
            >
              {archived ? "Unarchive" : "Archive"}
            </Button>
            <Button size="compact" onClick={() => setSkuOpen("new")}>
              Add SKU
            </Button>
          </>
        ) : null}
      </DashboardPageHeader>
      <Card>
        {skus.length === 0 ? (
          <DashboardEmpty title="No SKUs yet." hint="The register sells SKUs. Add one with its price." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Variant</TableHead>
                <TableHead className="text-right">Price</TableHead>
                {hasBarcode ? <TableHead>Barcode</TableHead> : null}
                <TableHead>Tax class</TableHead>
                {hasFlags ? <TableHead>Flags</TableHead> : null}
                <TableHead aria-label="Actions" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {skus.map((sku) => {
                const price = prices?.get(sku.id);
                return (
                  <TableRow key={sku.id} className="relative">
                    <TableCell className="whitespace-nowrap font-medium">
                      {mayEdit ? (
                        <button
                          type="button"
                          aria-label={`Edit ${sku.code}`}
                          className="font-medium after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-ring"
                          onClick={() => setSkuOpen(sku)}
                        >
                          {sku.code}
                        </button>
                      ) : (
                        sku.code
                      )}
                    </TableCell>
                    <TableCell>{sku.variant || "—"}</TableCell>
                    <TableCell className="whitespace-nowrap text-right tabular-nums">
                      {price !== undefined ? (
                        money(price)
                      ) : prices === undefined ? (
                        "—"
                      ) : (
                        <span className="relative z-10 inline-flex items-center gap-2">
                          <Badge variant="warning">No price</Badge>
                          {mayPrice && !sku.archived ? (
                            <Button size="compact" variant="secondary" onClick={() => setPricing(sku)}>
                              Set price
                            </Button>
                          ) : null}
                        </span>
                      )}
                    </TableCell>
                    {hasBarcode ? <TableCell>{sku.barcode ?? "—"}</TableCell> : null}
                    <TableCell>{taxClasses.data?.find((each) => each.id === sku.taxClassId)?.name}</TableCell>
                    {hasFlags ? (
                      <TableCell>
                        <div className="flex flex-wrap gap-1.5">
                          {sku.archived ? <Badge variant="warning">Archived</Badge> : null}
                          {sku.discountable ? null : <Badge>No discount</Badge>}
                          {sku.soldAlone ? null : <Badge>Add-on only</Badge>}
                          {sku.openPrice ? <Badge>Open price</Badge> : null}
                        </div>
                      </TableCell>
                    ) : null}
                    <TableCell>
                      <div className="relative z-10 flex justify-end">
                        <Menu label={`Actions for ${sku.code}`} actions={actionsFor(sku)} />
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>
      <DashboardProductModifiers productId={id} offeredIds={product.modifierGroupIds} />
      {archiving === undefined ? null : (
        <DashboardConfirmDialog
          title={`Archive ${archiving === "product" ? name : archiving.code}?`}
          description={
            archiving === "product"
              ? "The register stops selling this product and all its SKUs. Past sales keep it, and you can unarchive it."
              : `The register stops selling ${archiving.code}. Past sales keep it, and you can unarchive it.`
          }
          action={archiving === "product" ? "Archive product" : "Archive SKU"}
          pending={updateProduct.isPending || updateSku.isPending}
          error={updateProduct.error ?? updateSku.error}
          onConfirm={() =>
            archiving === "product" ? setProductArchived(true, true) : setSkuArchived(archiving, true, true)
          }
          onClose={() => setArchiving(undefined)}
        />
      )}
      {pricing === undefined || listId === undefined ? null : (
        <DashboardPriceRowDialog
          priceListId={listId}
          skuId={pricing.id}
          groups={groups.data ?? []}
          channels={channels.data ?? []}
          onClose={() => setPricing(undefined)}
        />
      )}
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
      {skuOpen === undefined || taxClasses.data === undefined ? null : (
        <DashboardSkuDialog
          productId={id}
          taxClasses={taxClasses.data}
          {...(skuOpen === "new" ? {} : { sku: skuOpen })}
          onClose={() => {
            setSkuOpen(undefined);
            onAddingSkuDone?.();
          }}
        />
      )}
    </>
  );
}
