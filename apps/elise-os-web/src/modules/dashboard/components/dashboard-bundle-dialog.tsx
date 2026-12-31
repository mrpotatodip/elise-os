import type { Bundle, Sku } from "@repo/contracts";

import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from "#/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";

import { useDashboardBundle } from "../hooks/use-dashboard-catalogue.ts";
import { useDashboardMay } from "../hooks/use-dashboard.ts";
import { useDashboardSkuNames } from "../hooks/use-dashboard-sku-names.ts";
import { DashboardBundleForm } from "./dashboard-bundle-form.tsx";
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
        <DialogBody>
          {bundle.data === undefined ? (
            <DashboardLoadState error={bundle.error} onRetry={() => void bundle.refetch()} />
          ) : bundle.data !== null ? (
            <Components bundle={bundle.data} />
          ) : mayEdit ? (
            <DashboardBundleForm skuId={sku.id} onCancel={onClose} />
          ) : (
            <p className="text-sm text-muted-foreground">This SKU is not a bundle.</p>
          )}
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

function Components({ bundle }: { readonly bundle: Bundle }) {
  const skuName = useDashboardSkuNames();
  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">
        {bundle.allOrNothing ? "Only the whole bundle can be credited." : "An unused part can be credited on its own."}{" "}
        Components never change. For other components, set up a new SKU.
      </p>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>SKU</TableHead>
            <TableHead>Quantity</TableHead>
            <TableHead>Priced</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {bundle.components.map((component, index) => (
            <TableRow key={index}>
              <TableCell>{skuName(component.skuId)}</TableCell>
              <TableCell>{component.quantity}</TableCell>
              <TableCell>{component.pricing === "fixed" ? "At its own price" : "Share of the rest"}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
