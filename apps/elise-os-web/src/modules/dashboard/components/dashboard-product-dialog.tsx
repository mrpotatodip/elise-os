import { useForm } from "@tanstack/react-form";

import type { Category } from "@repo/contracts";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from "#/components/ui/dialog";

import { useDashboardCatalogueActions } from "../hooks/use-dashboard-catalogue-actions.ts";
import { DashboardProductFormSchema, type DashboardProductForm } from "../schemas/dashboard-catalogue-forms.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { DashboardSelectField } from "./dashboard-select-field.tsx";
import { DashboardTextField } from "./dashboard-text-field.tsx";

export type DashboardProductDialogProps = {
  readonly categories: readonly Category[];
  readonly product?: { readonly id: string; readonly name: string; readonly categoryId: string };
  readonly onClose: () => void;
  readonly onSaved?: (productId: string) => void;
};

export function DashboardProductDialog({ categories, product, onClose, onSaved }: DashboardProductDialogProps) {
  const { addProduct, updateProduct } = useDashboardCatalogueActions();
  const saving = addProduct.isPending || updateProduct.isPending;
  const error = addProduct.error ?? updateProduct.error;
  const done = (saved: { id: string }) => {
    onClose();
    onSaved?.(saved.id);
  };
  const defaults: DashboardProductForm = { name: product?.name ?? "", categoryId: product?.categoryId ?? "" };
  const form = useForm({
    defaultValues: defaults,
    validators: { onSubmit: DashboardProductFormSchema },
    onSubmit: ({ value }) => {
      if (product === undefined) addProduct.mutate(value, { onSuccess: done });
      else updateProduct.mutate({ productId: product.id, body: value }, { onSuccess: done });
    },
  });
  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{product === undefined ? "Add product" : "Edit product"}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <form
            noValidate
            className="grid gap-5"
            onSubmit={(event) => {
              event.preventDefault();
              void form.handleSubmit();
            }}
          >
            <form.Field name="name">
              {(field) => (
                <DashboardTextField
                  id="product-name"
                  label="Name"
                  value={field.state.value}
                  message={field.state.meta.errors[0]?.message}
                  onChange={field.handleChange}
                />
              )}
            </form.Field>
            <form.Field name="categoryId">
              {(field) => (
                <DashboardSelectField
                  id="product-category"
                  label="Category"
                  value={field.state.value}
                  options={[
                    { value: "", label: "Pick a category" },
                    ...categories.map((category) => ({ value: category.id, label: category.name })),
                  ]}
                  message={field.state.meta.errors[0]?.message}
                  onChange={field.handleChange}
                />
              )}
            </form.Field>
            {error === null ? null : <Alert>{dashboardProblem(error)}</Alert>}
            <Button type="submit" size="large" disabled={saving}>
              {saving ? "Please wait…" : "Save"}
            </Button>
          </form>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
