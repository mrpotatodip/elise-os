import { useState } from "react";

import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";

import { useDashboardCatalogueActions } from "../hooks/use-dashboard-catalogue-actions.ts";
import { useDashboardCategories, useDashboardTaxClasses } from "../hooks/use-dashboard-catalogue.ts";
import { useDashboardMay } from "../hooks/use-dashboard.ts";
import { DashboardBreadcrumb } from "./dashboard-breadcrumb.tsx";
import { DashboardLoadState } from "./dashboard-load-state.tsx";
import { DashboardNameDialog } from "./dashboard-name-dialog.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";

export function DashboardCatalogueSetup() {
  const categories = useDashboardCategories();
  const taxClasses = useDashboardTaxClasses();
  const mayEdit = useDashboardMay("catalogue.manage");
  const { addCategory, addTaxClass } = useDashboardCatalogueActions();
  const [adding, setAdding] = useState<"category" | "tax-class">();
  const close = () => setAdding(undefined);

  return (
    <>
      <DashboardBreadcrumb parent="Catalogue" to="/dashboard/catalogue" current="Categories and tax classes" />
      <DashboardPageHeader title="Categories and tax classes" description="How products are grouped and taxed." />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between gap-3 border-b px-5 py-3">
            <h2 className="text-sm font-semibold">Categories</h2>
            {mayEdit ? (
              <Button size="compact" variant="secondary" onClick={() => setAdding("category")}>
                Add category
              </Button>
            ) : null}
          </div>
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
        </Card>
        <Card>
          <div className="flex items-center justify-between gap-3 border-b px-5 py-3">
            <h2 className="text-sm font-semibold">Tax classes</h2>
            {mayEdit ? (
              <Button size="compact" variant="secondary" onClick={() => setAdding("tax-class")}>
                Add tax class
              </Button>
            ) : null}
          </div>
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
        </Card>
      </div>
      {adding === "category" ? (
        <DashboardNameDialog
          title="Add category"
          action="Add category"
          id="category"
          label="Category name"
          pending={addCategory.isPending}
          error={addCategory.error}
          onSave={({ name }) => addCategory.mutate({ name }, { onSuccess: close })}
          onClose={close}
        />
      ) : null}
      {adding === "tax-class" ? (
        <DashboardNameDialog
          title="Add tax class"
          action="Add tax class"
          id="tax-class"
          label="Tax class name"
          keyed
          pending={addTaxClass.isPending}
          error={addTaxClass.error}
          onSave={(saved) => addTaxClass.mutate(saved, { onSuccess: close })}
          onClose={close}
        />
      ) : null}
    </>
  );
}
