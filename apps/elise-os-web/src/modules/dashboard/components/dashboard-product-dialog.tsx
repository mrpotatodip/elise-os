import { useForm } from "@tanstack/react-form";

import type { Category } from "@repo/contracts";

import { useDashboardCatalogueActions } from "../hooks/use-dashboard-catalogue-actions.ts";
import { DashboardProductFormSchema, type DashboardProductForm } from "../schemas/dashboard-catalogue-forms.ts";
import { DashboardFormDialog } from "./dashboard-form-dialog.tsx";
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
    <DashboardFormDialog
      title={product === undefined ? "Add product" : "Edit product"}
      action={product === undefined ? "Add product" : "Save changes"}
      pending={saving}
      error={error}
      onSubmit={() => void form.handleSubmit()}
      onClose={onClose}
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
    </DashboardFormDialog>
  );
}
