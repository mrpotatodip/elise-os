import type { ImportRow } from "@repo/contracts";

import { Badge } from "#/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#/components/ui/table";

const OUTCOMES = {
  created: { label: "New", variant: "success" },
  changed: { label: "Changed", variant: "warning" },
  unchanged: { label: "Unchanged", variant: "outline" },
  refused: { label: "Refused", variant: "warning" },
} as const;

export type DashboardImportRowsProps = { readonly rows: readonly ImportRow[] };

export function DashboardImportRows({ rows }: DashboardImportRowsProps) {
  const counts = Object.entries(OUTCOMES).map(
    ([outcome, { label }]) => `${label}: ${rows.filter((row) => row.outcome === outcome).length}`,
  );
  return (
    <>
      <p className="border-b px-5 py-3 text-sm font-medium">{counts.join(" · ")}</p>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Line</TableHead>
            <TableHead>SKU code</TableHead>
            <TableHead>Result</TableHead>
            <TableHead>Notes</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.line}>
              <TableCell>{row.line}</TableCell>
              <TableCell>{row.key}</TableCell>
              <TableCell>
                <Badge variant={OUTCOMES[row.outcome].variant}>{OUTCOMES[row.outcome].label}</Badge>
              </TableCell>
              <TableCell className={row.outcome === "refused" ? "text-status-danger" : undefined}>
                {row.notes.join(". ")}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </>
  );
}
