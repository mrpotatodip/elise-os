import { Check } from "lucide-react";

import { Button } from "#/components/ui/button";
import { TouchDialog } from "#/components/ui/touch-dialog";
import type { TillOrder } from "#/modules/shared";

import { formatAmount } from "../utils/terminal-money.ts";
import { dueOf } from "../utils/terminal-view.ts";

export type TerminalPayOrdersProps = {
  // -----
  // The open order, which the payment always takes, and those that can join it.
  // -----
  readonly order: TillOrder;
  readonly others: readonly TillOrder[];
  readonly picked: readonly string[];
  readonly titleOf: (order: TillOrder) => string;
  readonly onPick: (orderIds: string[]) => void;
  readonly onClose: () => void;
};

export function TerminalPayOrders({ order, others, picked, titleOf, onPick, onClose }: TerminalPayOrdersProps) {
  const paying = [order, ...others.filter((each) => picked.includes(each.id))];
  const total = paying.reduce((sum, each) => sum + dueOf(each), 0);
  const label = (each: TillOrder) => (
    <span className="min-w-0 flex-1 text-left">
      <span className="block truncate font-semibold">{titleOf(each)}</span>
      {titleOf(each) === each.number ? null : (
        <span className="block text-sm text-muted-foreground tabular-nums">{each.number}</span>
      )}
    </span>
  );
  return (
    <TouchDialog title="Pay several orders" onClose={onClose}>
      <ul className="space-y-2">
        <li className="flex min-h-14 items-center gap-3 rounded-xl bg-muted px-4">
          <Check aria-hidden className="size-5 shrink-0" />
          {label(order)}
          <span className="font-semibold tabular-nums">{formatAmount(dueOf(order))}</span>
        </li>
        {others.map((each) => {
          const on = picked.includes(each.id);
          return (
            <li key={each.id}>
              <Button
                variant="outline"
                className="h-auto min-h-14 w-full gap-3 px-4 py-2 aria-pressed:border-primary"
                aria-pressed={on}
                onClick={() => onPick(on ? picked.filter((id) => id !== each.id) : [...picked, each.id])}
              >
                <Check aria-hidden className={on ? "size-5 shrink-0" : "invisible size-5 shrink-0"} />
                {label(each)}
                <span className="font-semibold tabular-nums">{formatAmount(dueOf(each))}</span>
              </Button>
            </li>
          );
        })}
      </ul>
      <p aria-live="polite" className="flex items-baseline justify-between gap-3 text-lg font-semibold">
        <span>{paying.length === 1 ? "1 order" : `${paying.length} orders`}</span>
        <span className="text-2xl tabular-nums">{formatAmount(total)}</span>
      </p>
      <Button className="min-h-14 w-full text-lg font-semibold" onClick={onClose}>
        Done
      </Button>
    </TouchDialog>
  );
}
