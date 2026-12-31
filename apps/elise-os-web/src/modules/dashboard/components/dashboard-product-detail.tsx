import { useState } from "react";

import type { Product, Sku } from "@repo/contracts";

import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { DataTable } from "#/components/ui/data-table";
import { Menu, type MenuAction } from "#/components/ui/menu";
import { dataTableColumns } from "#/lib/data-table";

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

type SkuRow = {
  readonly sku: Sku;
  // -----
  // A dash while prices load, and nothing when the SKU has none.
  // -----
  readonly price: number | "—" | undefined;
  readonly taxClass: string | undefined;
  readonly actions: readonly MenuAction[];
  readonly onEdit: ((sku: Sku) => void) | undefined;
  readonly onPrice: ((sku: Sku) => void) | undefined;
};

function SkuCode({ sku, onEdit }: SkuRow) {
  if (onEdit === undefined) return sku.code;
  return (
    <button
      type="button"
      aria-label={`Edit ${sku.code}`}
      className="font-medium after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-ring"
      onClick={() => onEdit(sku)}
    >
      {sku.code}
    </button>
  );
}

function SkuPrice({ sku, price, onPrice }: SkuRow) {
  const money = useDashboardMoney();
  if (price === "—") return price;
  if (price !== undefined) return money(price);
  return (
    <span className="relative z-10 inline-flex items-center gap-2">
      <Badge status variant="warning">
        No price
      </Badge>
      {onPrice === undefined ? null : (
        <Button variant="outline" onClick={() => onPrice(sku)}>
          Set price
        </Button>
      )}
    </span>
  );
}

function SkuFlags({ sku }: { readonly sku: Sku }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {sku.archived ? (
        <Badge status variant="warning">
          Archived
        </Badge>
      ) : null}
      {sku.discountable ? null : <Badge variant="neutral">No discount</Badge>}
      {sku.soldAlone ? null : <Badge variant="neutral">Add-on only</Badge>}
      {sku.openPrice ? <Badge variant="neutral">Open price</Badge> : null}
    </div>
  );
}

const column = dataTableColumns<SkuRow>();
const COLUMNS = column.columns([
  column.display({
    id: "code",
    header: "Code",
    meta: { cell: "whitespace-nowrap font-medium" },
    cell: ({ row }) => <SkuCode {...row.original} />,
  }),
  column.display({ id: "variant", header: "Variant", cell: ({ row }) => row.original.sku.variant || "—" }),
  column.display({
    id: "price",
    header: "Price",
    meta: { head: "text-right", cell: "whitespace-nowrap text-right tabular-nums" },
    cell: ({ row }) => <SkuPrice {...row.original} />,
  }),
  column.display({ id: "barcode", header: "Barcode", cell: ({ row }) => row.original.sku.barcode ?? "—" }),
  column.display({ id: "taxClass", header: "Tax class", cell: ({ row }) => row.original.taxClass }),
  column.display({ id: "flags", header: "Flags", cell: ({ row }) => <SkuFlags sku={row.original.sku} /> }),
  column.display({
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => (
      <div className="relative z-10 flex justify-end">
        <Menu label={`Actions for ${row.original.sku.code}`} actions={row.original.actions} />
      </div>
    ),
  }),
]);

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
        {archived ? (
          <Badge status variant="warning">
            Archived
          </Badge>
        ) : null}
        {mayEdit ? (
          <>
            <Button variant="outline" onClick={() => setEditing(true)}>
              Edit
            </Button>
            <Button
              variant="outline"
              disabled={updateProduct.isPending}
              onClick={() => (archived ? setProductArchived(false, false) : setArchiving("product"))}
            >
              {archived ? "Unarchive" : "Archive"}
            </Button>
            <Button onClick={() => setSkuOpen("new")}>Add SKU</Button>
          </>
        ) : null}
      </DashboardPageHeader>
      <Card>
        {skus.length === 0 ? (
          <DashboardEmpty title="No SKUs yet." hint="The register sells SKUs. Add one with its price." />
        ) : (
          <DataTable
            columns={COLUMNS.filter(
              (each) => (hasBarcode || each.id !== "barcode") && (hasFlags || each.id !== "flags"),
            )}
            data={skus.map((sku) => ({
              sku,
              price: prices === undefined ? ("—" as const) : prices.get(sku.id),
              taxClass: taxClasses.data?.find((each) => each.id === sku.taxClassId)?.name,
              actions: actionsFor(sku),
              onEdit: mayEdit ? setSkuOpen : undefined,
              onPrice: mayPrice && !sku.archived ? setPricing : undefined,
            }))}
            rowId={(row) => row.sku.id}
            rowClassName={() => "relative"}
          />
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
