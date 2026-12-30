import { useForm } from "@tanstack/react-form";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { Field } from "#/components/ui/field";
import { Input } from "#/components/ui/input";

import { useDashboardImport } from "../hooks/use-dashboard-import.ts";
import { DashboardImportFormSchema, type DashboardImportForm } from "../schemas/dashboard-import-form.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { DashboardImportRows } from "./dashboard-import-rows.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";
import { DashboardTextField } from "./dashboard-text-field.tsx";

const EMPTY: DashboardImportForm = { csv: "", effectiveFrom: "" };

const toBody = (value: DashboardImportForm) => ({ kind: "catalogue", mode: "preview", ...value }) as const;

export function DashboardImport() {
  const { preview, apply } = useDashboardImport();
  const form = useForm({
    defaultValues: EMPTY,
    validators: { onSubmit: DashboardImportFormSchema },
    onSubmit: ({ value }) => preview.mutate(toBody(value)),
  });
  const forget = () => {
    preview.reset();
    apply.reset();
  };
  const result = apply.data ?? preview.data;
  const error = apply.error ?? preview.error;
  const mayApply =
    preview.data !== undefined &&
    apply.data === undefined &&
    preview.data.rows.every((row) => row.outcome !== "refused") &&
    preview.data.rows.some((row) => row.outcome !== "unchanged");

  return (
    <>
      <DashboardPageHeader
        title="CSV import"
        description="Add and update the catalogue from one file, a SKU per row."
      />
      <Card>
        <form
          noValidate
          className="grid max-w-xl gap-5 p-5"
          onSubmit={(event) => {
            event.preventDefault();
            apply.reset();
            void form.handleSubmit();
          }}
        >
          <p className="text-sm leading-relaxed text-muted-foreground">
            Columns: sku_code, category, product, variant, barcode, tax_class, customer_rule, discountable, sold_alone,
            open_price, price. The first three are needed. A blank cell keeps what a known SKU has. Write prices as
            150.00, and at most 1,000 rows.
          </p>
          <form.Field name="csv">
            {(field) => (
              <Field id="import-file" label="File" message={field.state.meta.errors[0]?.message}>
                <Input
                  id="import-file"
                  type="file"
                  density="compact"
                  accept=".csv,text/csv"
                  aria-invalid={field.state.meta.errors.length > 0}
                  onChange={(event) => {
                    forget();
                    const file = event.target.files?.[0];
                    if (file === undefined) field.handleChange("");
                    else void file.text().then(field.handleChange);
                  }}
                />
              </Field>
            )}
          </form.Field>
          <form.Field name="effectiveFrom">
            {(field) => (
              <DashboardTextField
                id="import-from"
                label="New prices start on"
                type="date"
                value={field.state.value}
                message={field.state.meta.errors[0]?.message}
                onChange={(value) => {
                  forget();
                  field.handleChange(value);
                }}
              />
            )}
          </form.Field>
          {error === null ? null : <Alert>{dashboardProblem(error)}</Alert>}
          <div className="flex flex-wrap gap-3">
            <Button type="submit" size="large" variant="secondary" disabled={preview.isPending}>
              {preview.isPending ? "Please wait…" : "Preview"}
            </Button>
            <Button
              size="large"
              disabled={!mayApply || apply.isPending}
              onClick={() => apply.mutate(toBody(form.state.values))}
            >
              {apply.isPending ? "Please wait…" : "Apply"}
            </Button>
          </div>
          {apply.data === undefined ? null : <p className="text-sm font-medium">The file has been imported.</p>}
        </form>
      </Card>
      {result === undefined ? null : (
        <Card>
          <DashboardImportRows rows={result.rows} />
        </Card>
      )}
    </>
  );
}
