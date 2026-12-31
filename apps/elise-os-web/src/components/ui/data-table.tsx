import { type Header, type RowData, useTable } from "@tanstack/react-table";

import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "#/components/ui/table";
import { type DataTableColumns, type DataTableFeatures, dataTableFeatures } from "#/lib/data-table";

export type DataTableProps<TData extends RowData> = {
  readonly columns: DataTableColumns<TData>;
  readonly data: ReadonlyArray<TData>;
  readonly rowId: (row: TData) => string;
  readonly rowClassName?: (row: TData) => string | undefined;
  readonly label?: string;
};

// -----
// A column with no footer of its own joins the totals cell to its left.
// -----
function totalsCells<TData extends RowData>(headers: ReadonlyArray<Header<DataTableFeatures, TData>>) {
  const cells: { header: Header<DataTableFeatures, TData>; span: number }[] = [];
  for (const header of headers) {
    const last = cells.at(-1);
    if (header.column.columnDef.footer === undefined && last !== undefined) last.span += 1;
    else cells.push({ header, span: 1 });
  }
  return cells;
}

export function DataTable<TData extends RowData>(props: DataTableProps<TData>) {
  const { columns, data, rowId, rowClassName, label } = props;
  const table = useTable({ features: dataTableFeatures, columns, data, getRowId: rowId });
  const totals = table.getFooterGroups()[0]?.headers ?? [];
  return (
    <Table aria-label={label}>
      <TableHeader>
        {table.getHeaderGroups().map((group) => (
          <TableRow key={group.id}>
            {group.headers.map((header) => (
              <TableHead key={header.id} className={header.column.columnDef.meta?.head}>
                <table.FlexRender header={header} />
              </TableHead>
            ))}
          </TableRow>
        ))}
      </TableHeader>
      <TableBody>
        {table.getRowModel().rows.map((row) => (
          <TableRow key={row.id} className={rowClassName?.(row.original)}>
            {row.getAllCells().map((cell) => (
              <TableCell key={cell.id} className={cell.column.columnDef.meta?.cell}>
                <table.FlexRender cell={cell} />
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
      {totals.every((header) => header.column.columnDef.footer === undefined) ? null : (
        <TableFooter>
          <TableRow>
            {totalsCells(totals).map(({ header, span }) => (
              <TableCell key={header.id} colSpan={span} className={header.column.columnDef.meta?.cell}>
                <table.FlexRender footer={header} />
              </TableCell>
            ))}
          </TableRow>
        </TableFooter>
      )}
    </Table>
  );
}
