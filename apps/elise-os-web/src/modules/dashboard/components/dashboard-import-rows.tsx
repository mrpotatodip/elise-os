import type { ImportRow } from "@repo/contracts";

import { Badge } from "#/components/ui/badge";
import { CardContent, CardDescription, CardHeader, CardTitle } from "#/components/ui/card";
import { DataTable } from "#/components/ui/data-table";
import { dataTableColumns } from "#/lib/data-table";

const OUTCOMES = {
  created: { label: "New", variant: "success" },
  changed: { label: "Changed", variant: "warning" },
  unchanged: { label: "Unchanged", variant: "outline" },
  refused: { label: "Refused", variant: "warning" },
} as const;

const column = dataTableColumns<ImportRow>();
const COLUMNS = column.columns([
  column.display({ id: "line", header: "Line", cell: ({ row }) => row.original.line }),
  column.display({ id: "key", header: "SKU code", cell: ({ row }) => row.original.key }),
  column.display({
    id: "result",
    header: "Result",
    cell: ({ row }) => (
      <Badge status variant={OUTCOMES[row.original.outcome].variant}>
        {OUTCOMES[row.original.outcome].label}
      </Badge>
    ),
  }),
  column.display({
    id: "notes",
    header: "Notes",
    cell: ({ row: { original } }) => (
      <span className={original.outcome === "refused" ? "text-status-danger" : undefined}>
        {original.notes.join(". ")}
      </span>
    ),
  }),
]);

export type DashboardImportRowsProps = { readonly rows: readonly ImportRow[] };

export function DashboardImportRows({ rows }: DashboardImportRowsProps) {
  const counts = Object.entries(OUTCOMES).map(
    ([outcome, { label }]) => `${label}: ${rows.filter((row) => row.outcome === outcome).length}`,
  );
  return (
    <>
      <CardHeader>
        <CardTitle>Rows in the file</CardTitle>
        <CardDescription>{counts.join(" · ")}</CardDescription>
      </CardHeader>
      <CardContent className="overflow-hidden p-0">
        <DataTable columns={COLUMNS} data={rows} rowId={(row) => String(row.line)} />
      </CardContent>
    </>
  );
}
