import { ChevronDown, ChevronRight } from "lucide-react";
import { useState } from "react";

import { TableCell, TableRow } from "#/components/ui/table";
import { cn } from "#/lib/cn";

import { useDashboardMoney } from "../hooks/use-dashboard-money.ts";
import { formatDate } from "../utils/dashboard-moments.ts";
import type { DashboardPriceLine as Line } from "../utils/dashboard-price-lines.ts";

export type DashboardPriceLineProps = {
  readonly line: Line;
  readonly group: string | undefined;
  readonly channel: string | undefined;
  // -----
  // Undefined on the Standard list, which has no column to compare with.
  // -----
  readonly standard: number | null | undefined;
};

const NOWRAP = "whitespace-nowrap";
const AMOUNT = "whitespace-nowrap text-right tabular-nums";

export function DashboardPriceLine({ line, group, channel, standard }: DashboardPriceLineProps) {
  const { first, current, scheduled, history } = line;
  const money = useDashboardMoney();
  const [open, setOpen] = useState(false);
  const Chevron = open ? ChevronDown : ChevronRight;
  return (
    <>
      <TableRow>
        <TableCell className={cn(NOWRAP, "font-medium")}>{first.skuCode}</TableCell>
        <TableCell>{`${first.productName} ${first.variant}`}</TableCell>
        <TableCell className={NOWRAP}>{group ?? "—"}</TableCell>
        <TableCell className={NOWRAP}>{channel ?? "—"}</TableCell>
        {standard === undefined ? null : (
          <TableCell className={cn(AMOUNT, "text-muted-foreground")}>
            {standard === null ? "—" : money(standard)}
          </TableCell>
        )}
        <TableCell className={cn(AMOUNT, "font-medium")}>
          {current === undefined ? "—" : money(current.price)}
        </TableCell>
        <TableCell className={cn(NOWRAP, "text-muted-foreground")}>
          {current === undefined ? null : `Since ${formatDate(current.effectiveFrom)}`}
          {scheduled.map((row) => (
            <span key={row.id} className="block font-medium text-status-warning">
              {money(row.price)} from {formatDate(row.effectiveFrom)}
            </span>
          ))}
        </TableCell>
        <TableCell className="text-right">
          {history.length === 0 ? null : (
            <button
              type="button"
              aria-expanded={open}
              aria-label={`Price history of ${first.skuCode}`}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-xs text-muted-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
              onClick={() => setOpen(!open)}
            >
              <Chevron className="size-3.5" />
              {history.length} earlier
            </button>
          )}
        </TableCell>
      </TableRow>
      {open
        ? history.map((row) => (
            <TableRow key={row.id} className="bg-muted/30 text-muted-foreground">
              <TableCell colSpan={standard === undefined ? 4 : 5} />
              <TableCell className={AMOUNT}>{money(row.price)}</TableCell>
              <TableCell className={NOWRAP} colSpan={2}>
                From {formatDate(row.effectiveFrom)}
              </TableCell>
            </TableRow>
          ))
        : null}
    </>
  );
}
