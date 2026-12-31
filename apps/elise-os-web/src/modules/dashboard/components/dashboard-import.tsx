import { useForm } from "@tanstack/react-form";

import { Alert } from "#/components/ui/alert";
import { Button, buttonVariants } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { Field } from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { Select } from "#/components/ui/select";

import { useDashboardImport } from "../hooks/use-dashboard-import.ts";
import { DashboardImportFormSchema, type DashboardImportForm } from "../schemas/dashboard-import-form.ts";
import { dashboardProblem } from "../utils/dashboard-problems.ts";
import { DashboardImportRows } from "./dashboard-import-rows.tsx";
import { DashboardPageHeader } from "./dashboard-page-header.tsx";
import { DashboardTextField } from "./dashboard-text-field.tsx";

const EMPTY: DashboardImportForm = { kind: "catalogue", csv: "", effectiveFrom: "" };

const templateHref = (columns: string) => `data:text/csv;charset=utf-8,${encodeURIComponent(`${columns}\n`)}`;

const KINDS = {
  catalogue: {
    label: "Catalogue, a SKU per row",
    template:
      "sku_code,category,product,variant,barcode,tax_class,customer_rule,discountable,sold_alone,open_price,price",
    help: "Columns: sku_code, category, product, variant, barcode, tax_class, customer_rule, discountable, sold_alone, open_price, price. The first three are needed. A blank cell keeps what a known SKU has.",
  },
  prices: {
    label: "Prices, a price per row",
    template: "price_list,sku_code,price,customer_group,channel",
    help: "Columns: price_list, sku_code, price, customer_group, channel. The first three are needed. Name the price list; write the key of a customer group or channel, or leave it blank for all of them.",
  },
} as const;

const toBody = (value: DashboardImportForm) => ({ mode: "preview", ...value }) as const;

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
      <DashboardPageHeader title="CSV import" description="Add and update the catalogue or prices from one file." />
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
          <form.Field name="kind">
            {(field) => (
              <Field id="import-kind" label="What the file holds" message={undefined}>
                <Select
                  id="import-kind"
                  density="compact"
                  value={field.state.value}
                  onChange={(event) => {
                    forget();
                    field.handleChange(event.target.value === "prices" ? "prices" : "catalogue");
                  }}
                >
                  {Object.entries(KINDS).map(([kind, { label }]) => (
                    <option key={kind} value={kind}>
                      {label}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
          </form.Field>
          <form.Subscribe selector={(state) => state.values.kind}>
            {(kind) => (
              <div className="grid justify-items-start gap-3">
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {KINDS[kind].help} Write prices as 150.00, and at most 1,000 rows.
                </p>
                <a
                  href={templateHref(KINDS[kind].template)}
                  download={`${kind}-template.csv`}
                  className={buttonVariants({ variant: "secondary", size: "compact" })}
                >
                  Download template
                </a>
              </div>
            )}
          </form.Subscribe>
          <form.Field name="csv">
            {(field) => (
              <Field id="import-file" label="File" message={field.state.meta.errors[0]?.message}>
                <Input
                  id="import-file"
                  type="file"
                  density="compact"
                  className="py-2 file:mr-3 file:border-0 file:bg-transparent file:p-0 file:font-medium"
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
            {preview.data === undefined || apply.data !== undefined ? null : (
              <Button
                size="large"
                disabled={!mayApply || apply.isPending}
                onClick={() => apply.mutate(toBody(form.state.values))}
              >
                {apply.isPending ? "Please wait…" : "Apply"}
              </Button>
            )}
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
