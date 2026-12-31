import { type ColumnDef, createColumnHelper, type RowData, tableFeatures } from "@tanstack/react-table";

// -----
// What a column adds on top of its definition: a class for its header cell and
// one for its body and totals cells. No table sorts, filters, selects or pages:
// add the feature here only when one needs it.
// -----
export type DataTableColumnClasses = { head?: string; cell?: string };

// SAFETY: `columnMeta` is a type-only slot. The value is never read.
const features = tableFeatures({ columnMeta: {} as DataTableColumnClasses });

export const dataTableFeatures = features;

export type DataTableFeatures = typeof dataTableFeatures;

export type DataTableColumns<TData extends RowData> = ReadonlyArray<ColumnDef<DataTableFeatures, TData>>;

export const dataTableColumns = <TData extends RowData>() => createColumnHelper<DataTableFeatures, TData>();
