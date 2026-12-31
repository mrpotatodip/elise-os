import { ChevronDown, ChevronRight } from "lucide-react";
import { useState } from "react";

import type { PriceRowListItem } from "@repo/contracts";

import { DataTable } from "#/components/ui/data-table";
import { dataTableColumns } from "#/lib/data-table";

import { useDashboardMoney } from "../hooks/use-dashboard-money.ts";
import { formatDate } from "../utils/dashboard-moments.ts";
import type { DashboardPriceLine } from "../utils/dashboard-price-lines.ts";

export type DashboardPriceTableLine = {
  readonly line: DashboardPriceLine;
  readonly group: string | undefined;
  readonly channel: string | undefined;
  readonly standard: number | null;
};

export type DashboardPriceTableProps = {
  readonly lines: readonly DashboardPriceTableLine[];
  // -----
  // The Standard list has no column to compare with.
  // -----
  readonly compares: boolean;
};

type LineRow = DashboardPriceTableLine & {
  readonly kind: "line";
  readonly open: boolean;
  readonly onToggle: (key: string) => void;
};

type EarlierRow = { readonly kind: "earlier"; readonly price: PriceRowListItem };

type Row = LineRow | EarlierRow;

const NOWRAP = "whitespace-nowrap";
const AMOUNT = "whitespace-nowrap text-right tabular-nums";

function Money({ minor }: { readonly minor: number }) {
  return useDashboardMoney()(minor);
}

function PriceDates({ row }: { readonly row: Row }) {
  if (row.kind === "earlier") {
    return <span className={NOWRAP}>From {formatDate(row.price.effectiveFrom)}</span>;
  }
  const { current, scheduled } = row.line;
  return (
    <>
      {current === undefined ? null : `Since ${formatDate(current.effectiveFrom)}`}
      {scheduled.map((each) => (
        <span key={each.id} className="block font-medium text-status-warning">
          <Money minor={each.price} /> from {formatDate(each.effectiveFrom)}
        </span>
      ))}
    </>
  );
}

function CurrentPrice({ row }: { readonly row: Row }) {
  if (row.kind === "earlier") return <Money minor={row.price.price} />;
  const { current } = row.line;
  return <span className="font-medium">{current === undefined ? "—" : <Money minor={current.price} />}</span>;
}

function History({ row }: { readonly row: LineRow }) {
  const { history, first, key } = row.line;
  if (history.length === 0) return null;
  const Chevron = row.open ? ChevronDown : ChevronRight;
  return (
    <button
      type="button"
      aria-expanded={row.open}
      aria-label={`Price history of ${first.skuCode}`}
      className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-xs text-muted-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
      onClick={() => row.onToggle(key)}
    >
      <Chevron className="size-3.5" />
      {history.length} earlier
    </button>
  );
}

const column = dataTableColumns<Row>();
const STANDARD = column.display({
  id: "standard",
  header: "Standard",
  meta: { head: "text-right", cell: `${AMOUNT} text-muted-foreground` },
  cell: ({ row: { original } }) => {
    if (original.kind === "earlier") return null;
    return original.standard === null ? "—" : <Money minor={original.standard} />;
  },
});
const COLUMNS = column.columns([
  column.display({
    id: "sku",
    header: "SKU",
    meta: { cell: `${NOWRAP} font-medium` },
    cell: ({ row: { original } }) => (original.kind === "line" ? original.line.first.skuCode : null),
  }),
  column.display({
    id: "product",
    header: "Product",
    cell: ({ row: { original } }) =>
      original.kind === "line" ? `${original.line.first.productName} ${original.line.first.variant}` : null,
  }),
  column.display({
    id: "group",
    header: "Group",
    meta: { cell: NOWRAP },
    cell: ({ row: { original } }) => (original.kind === "line" ? (original.group ?? "—") : null),
  }),
  column.display({
    id: "channel",
    header: "Channel",
    meta: { cell: NOWRAP },
    cell: ({ row: { original } }) => (original.kind === "line" ? (original.channel ?? "—") : null),
  }),
  STANDARD,
  column.display({
    id: "price",
    header: "Price",
    meta: { head: "text-right", cell: AMOUNT },
    cell: ({ row }) => <CurrentPrice row={row.original} />,
  }),
  column.display({
    id: "dates",
    header: "Dates",
    meta: { cell: `${NOWRAP} text-muted-foreground` },
    cell: ({ row }) => <PriceDates row={row.original} />,
  }),
  column.display({
    id: "history",
    header: () => <span className="sr-only">History</span>,
    meta: { cell: "text-right" },
    cell: ({ row: { original } }) => (original.kind === "line" ? <History row={original} /> : null),
  }),
]);
const UNCOMPARED = COLUMNS.filter((each) => each !== STANDARD);

export function DashboardPriceTable({ lines, compares }: DashboardPriceTableProps) {
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  const toggle = (key: string) =>
    setOpened((before) => {
      const next = new Set(before);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  const rows = lines.flatMap((each): Row[] => {
    const open = opened.has(each.line.key);
    const line: Row = { ...each, kind: "line", open, onToggle: toggle };
    if (!open) return [line];
    return [line, ...each.line.history.map((price): Row => ({ kind: "earlier", price }))];
  });
  return (
    <DataTable
      columns={compares ? COLUMNS : UNCOMPARED}
      data={rows}
      rowId={(row) => (row.kind === "line" ? `line:${row.line.key}` : `price:${row.price.id}`)}
      rowClassName={(row) => (row.kind === "earlier" ? "bg-muted/30 text-muted-foreground" : undefined)}
    />
  );
}
