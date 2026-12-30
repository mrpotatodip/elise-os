import { useForm } from "@tanstack/react-form";
import { Link } from "@tanstack/react-router";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";

import { useDashboardCatalogueActions } from "../hooks/use-dashboard-catalogue-actions.ts";
import { useDashboardCategories, useDashboardTaxClasses } from "../hooks/use-dashboard-catalogue.ts";
import { useDashboardMay } from "../hooks/use-dashboard.ts";
import { DashboardCategoryFormSchema, DashboardTaxClassFormSchema } from "../schemas/dashboard-catalogue-forms.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";
import { DashboardTextField } from "./dashboard-text-field.tsx";

export function DashboardCatalogueSetup() {
  const categories = useDashboardCategories();
  const taxClasses = useDashboardTaxClasses();
  const mayEdit = useDashboardMay("catalogue.manage");

  return (
    <>
      <Link to="/dashboard/catalogue" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
        Back to the catalogue
      </Link>
      <DashboardPageHeader title="Categories and tax classes" description="How products are grouped and taxed." />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="border-b px-5 py-3 text-sm font-semibold">Categories</h2>
          {categories.data === undefined ? (
            <DashboardLoadState error={categories.error} onRetry={() => void categories.refetch()} />
          ) : (
            <ul className="divide-y text-sm">
              {categories.data.map((category) => (
                <li key={category.id} className="px-5 py-3">
                  {category.name}
                </li>
              ))}
            </ul>
          )}
          {mayEdit ? <AddCategory /> : null}
        </Card>
        <Card>
          <h2 className="border-b px-5 py-3 text-sm font-semibold">Tax classes</h2>
          {taxClasses.data === undefined ? (
            <DashboardLoadState error={taxClasses.error} onRetry={() => void taxClasses.refetch()} />
          ) : (
            <ul className="divide-y text-sm">
              {taxClasses.data.map((taxClass) => (
                <li key={taxClass.id} className="flex justify-between gap-3 px-5 py-3">
                  {taxClass.name}
                  <span className="text-muted-foreground">{taxClass.key}</span>
                </li>
              ))}
            </ul>
          )}
          {mayEdit ? <AddTaxClass /> : null}
        </Card>
      </div>
    </>
  );
}

function AddCategory() {
  const { addCategory } = useDashboardCatalogueActions();
  const form = useForm({
    defaultValues: { name: "" },
    validators: { onSubmit: DashboardCategoryFormSchema },
    onSubmit: ({ value, formApi }) => addCategory.mutate(value, { onSuccess: () => formApi.reset() }),
  });
  return (
    <form
      noValidate
      className="grid gap-4 border-t p-5"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field name="name">
        {(field) => (
          <DashboardTextField
            id="category-name"
            label="New category"
            value={field.state.value}
            message={field.state.meta.errors[0]?.message}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
      {addCategory.error === null ? null : <Alert>{dashboardProblem(addCategory.error)}</Alert>}
      <Button type="submit" size="compact" className="justify-self-start" disabled={addCategory.isPending}>
        Add category
      </Button>
    </form>
  );
}

function AddTaxClass() {
  const { addTaxClass } = useDashboardCatalogueActions();
  const form = useForm({
    defaultValues: { key: "", name: "" },
    validators: { onSubmit: DashboardTaxClassFormSchema },
    onSubmit: ({ value, formApi }) => addTaxClass.mutate(value, { onSuccess: () => formApi.reset() }),
  });
  return (
    <form
      noValidate
      className="grid gap-4 border-t p-5"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      {(["name", "key"] as const).map((name) => (
        <form.Field key={name} name={name}>
          {(field) => (
            <DashboardTextField
              id={`tax-class-${name}`}
              label={name === "name" ? "New tax class" : "Key"}
              value={field.state.value}
              message={field.state.meta.errors[0]?.message}
              onChange={field.handleChange}
            />
          )}
        </form.Field>
      ))}
      {addTaxClass.error === null ? null : <Alert>{dashboardProblem(addTaxClass.error)}</Alert>}
      <Button type="submit" size="compact" className="justify-self-start" disabled={addTaxClass.isPending}>
        Add tax class
      </Button>
    </form>
  );
}
