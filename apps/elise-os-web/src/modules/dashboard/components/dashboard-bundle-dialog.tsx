import type { Bundle, Sku } from "@repo/contracts";

import { Button } from "#/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "#/components/ui/dialog";
import { DataTable } from "#/components/ui/data-table";
import { dataTableColumns } from "#/lib/data-table";

import { useDashboardBundle } from "../hooks/use-dashboard-catalogue.ts";
import { useDashboardMay } from "../hooks/use-dashboard.ts";
import { useDashboardSkuNames } from "../hooks/use-dashboard-sku-names.ts";
import { DashboardBundleForm } from "./dashboard-bundle-form.tsx";
import { DashboardEmpty } from "./dashboard-empty.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";

export type DashboardBundleDialogProps = { readonly sku: Sku; readonly onClose: () => void };

export function DashboardBundleDialog({ sku, onClose }: DashboardBundleDialogProps) {
  const bundle = useDashboardBundle(sku.id);
  const mayEdit = useDashboardMay("catalogue.manage");
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Bundle: {sku.code}</DialogTitle>
        </DialogHeader>
        {bundle.data === null && mayEdit ? (
          <DashboardBundleForm skuId={sku.id} onCancel={onClose} />
        ) : (
          <>
            <DialogBody>
              {bundle.data === undefined ? (
                <DashboardLoadState error={bundle.error} onRetry={() => void bundle.refetch()} />
              ) : bundle.data === null ? (
                <DashboardEmpty title="This SKU is not a bundle." hint="A catalogue manager can set it up as one." />
              ) : (
                <Components bundle={bundle.data} />
              )}
            </DialogBody>
            <DialogFooter>
              <Button variant="ghost" onClick={onClose}>
                Done
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

type ComponentRow = Bundle["components"][number] & { readonly id: string; readonly name: string };

const column = dataTableColumns<ComponentRow>();
const COLUMNS = column.columns([
  column.display({ id: "sku", header: "SKU", cell: ({ row }) => row.original.name }),
  column.display({ id: "quantity", header: "Quantity", cell: ({ row }) => row.original.quantity }),
  column.display({
    id: "priced",
    header: "Priced",
    cell: ({ row }) => (row.original.pricing === "fixed" ? "At its own price" : "Share of the rest"),
  }),
]);

function Components({ bundle }: { readonly bundle: Bundle }) {
  const skuName = useDashboardSkuNames();
  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">
        {bundle.allOrNothing ? "Only the whole bundle can be credited." : "An unused part can be credited on its own."}{" "}
        Components never change. For other components, set up a new SKU.
      </p>
      <DataTable
        columns={COLUMNS}
        data={bundle.components.map((component, index) => ({
          ...component,
          id: String(index),
          name: skuName(component.skuId),
        }))}
        rowId={(row) => row.id}
      />
    </div>
  );
}
