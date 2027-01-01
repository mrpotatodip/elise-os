import type { TerminalCopy } from "@repo/contracts";
import { ArrowUpRight, Ban, Banknote, ReceiptText } from "lucide-react";
import { useState } from "react";

import { Alert } from "#/components/ui/alert";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Empty } from "#/components/ui/empty";
import { Problem } from "#/components/ui/problem";
import { TouchDialog } from "#/components/ui/touch-dialog";
import { cn } from "#/lib/cn";
import type { TillLine, TillOrder } from "#/modules/shared";

import type { TerminalQueue } from "../hooks/use-terminal-actions.ts";
import { useTerminalDevice } from "../hooks/use-terminal-device.ts";
import { cashTender, changeOf } from "../utils/terminal-actions.ts";
import { skuName } from "../utils/terminal-catalogue.ts";
import { type LineRow, lineRows } from "../utils/terminal-lines.ts";
import { formatAmount } from "../utils/terminal-money.ts";
import { modulesOn, orderWordsOf } from "../utils/terminal-module-set.ts";
import { dueOf, totalOf } from "../utils/terminal-view.ts";
import { TerminalAmountForm } from "./terminal-amount-form.tsx";
import { TerminalVoidForm } from "./terminal-void-form.tsx";

export type TerminalOrderProps = {
  readonly copy: TerminalCopy;
  readonly order: TillOrder;
  readonly queue: TerminalQueue;
  readonly onOpenScreen: (module: string) => void;
  readonly onPaid: (change: number) => void;
  readonly onVoided: () => void;
};

const nameOf = (copy: TerminalCopy, { skuId, modifierSkuIds }: TillLine) =>
  [skuName(copy, skuId), ...modifierSkuIds.map((id) => skuName(copy, id))].join(" + ");

// -----
// A share split off a line by amount holds no units (ADR 0018).
// -----
const rowName = (copy: TerminalCopy, { bundleSkuId, count, last }: LineRow) => {
  if (bundleSkuId !== null) return `${count} × ${skuName(copy, bundleSkuId)}`;
  const [line] = last;
  if (line === undefined) return "";
  return count === 0 ? `Share of ${nameOf(copy, line)}` : `${count} × ${nameOf(copy, line)}`;
};

// -----
// The exact amount, then the next whole notes above it, in hundredths.
// -----
const cashSuggestions = (due: number) =>
  [...new Set([due, ...[10_000, 50_000, 100_000].map((note) => due + ((note - (due % note)) % note))])].slice(0, 4);

// -----
// A row added or grown while the order is shown is brought into view. Only the
// list scrolls: on a narrow screen the page holds the items too, and moving it
// would take the tiles from under the finger.
// -----
const reveal = (row: HTMLElement | null) => {
  const list = row?.parentElement;
  if (row === null || !list) return;
  const [seen, box] = [list.getBoundingClientRect(), row.getBoundingClientRect()];
  if (box.top < seen.top) list.scrollTop -= seen.top - box.top;
  else if (box.bottom > seen.bottom) list.scrollTop += box.bottom - seen.bottom;
};
const keyOf = (row: LineRow) => `${row.key} ${row.count}`;

// -----
// A quiet button drawn smaller than what a finger can press, which is 48px.
// -----
const CHIP = "inline-flex items-center gap-1.5 rounded-lg border border-foreground/20 px-2.5 py-1.5 text-sm";

type Voiding = { readonly name: string; readonly row: LineRow | null };

export function TerminalOrder({ copy, order, queue, onOpenScreen, onPaid, onVoided }: TerminalOrderProps) {
  const due = dueOf(order);
  const { modules } = useTerminalDevice();
  const on = modulesOn(modules, copy);
  const words = orderWordsOf(on, order);
  // -----
  // The POS's payment check extension point (ADR 0024): the first refusal
  // answers, and its module's screen is offered beside it.
  // -----
  const [refused] = on.flatMap(([name, { paymentCheck, screen }]) => {
    const refusal = paymentCheck?.(order) ?? null;
    return refusal === null ? [] : [{ name, screen, refusal }];
  });
  const rows = lineRows(order.lines);
  const [first] = useState(() => new Set(rows.map(keyOf)));
  const [voiding, setVoiding] = useState<Voiding | null>(null);
  // -----
  // An order with any payment is never voided, nor are its lines (ADR 0018).
  // -----
  const voidable = order.paid === 0 && !order.voided;
  const paidUp = !order.voided && order.paid > 0 && due <= 0;
  const overpaid = !order.voided && due < 0;
  const keep = () => {
    queue.clearProblem();
    setVoiding(null);
  };
  // -----
  // Each line is voided on its own (ADR 0018), so a bundle's go one by one.
  // -----
  const voidLines = (lines: readonly TillLine[], reason: string) => {
    const [line, ...rest] = lines;
    if (line === undefined) {
      keep();
      return;
    }
    queue.mutate(
      { type: "line.void", orderId: order.id, lineId: line.id, reason },
      { onSuccess: () => voidLines(rest, reason) },
    );
  };
  return (
    <div className="flex min-h-0 flex-1 flex-col md:max-lg:portrait:grid md:max-lg:portrait:grid-cols-2 md:max-lg:portrait:grid-rows-[auto_minmax(0,1fr)]">
      <div className="space-y-3 border-b px-4 py-4 lg:px-6">
        <div className="flex min-h-12 items-center gap-2">
          <h2 className="min-w-0 flex-1 text-lg font-semibold">Order {order.number}</h2>
          {paidUp ? <Badge variant={overpaid ? "warning" : "success"}>{overpaid ? "Overpaid" : "Paid"}</Badge> : null}
          {voidable ? (
            <Button variant="ghost" className="px-0" onClick={() => setVoiding({ name: order.number, row: null })}>
              <span className={CHIP}>
                <Ban aria-hidden className="size-4" />
                Void order
              </span>
            </Button>
          ) : null}
        </div>
        {order.externalId === null || words?.showsExternalId === true ? null : (
          <p className="text-sm break-words">External ID {order.externalId}</p>
        )}
        {on.map(([name, { summary, screen }]) => {
          const line = summary?.(order) ?? null;
          if (line === null) return null;
          return (
            <div key={name} className="space-y-4">
              <p className="text-sm leading-6 break-words whitespace-pre-line text-muted-foreground first-line:font-semibold first-line:text-foreground">
                {line}
              </p>
              {screen === undefined || refused?.name === name ? null : (
                <Button variant="outline" className="w-full" onClick={() => onOpenScreen(name)}>
                  <ArrowUpRight aria-hidden className="size-4" />
                  Open in {screen.label}
                </Button>
              )}
            </div>
          );
        })}
      </div>
      <ul className="min-h-24 flex-1 overflow-y-auto">
        {rows.length > 0 || order.voided ? null : (
          <li className="grid h-full place-items-center">
            <Empty icon={ReceiptText}>{order.closed ? "No items on this order." : "Tap an item to add it."}</Empty>
          </li>
        )}
        {rows.map((row) => {
          const name = rowName(copy, row);
          const [line] = row.last;
          return (
            <li
              key={keyOf(row)}
              ref={reveal}
              className={cn(
                "flex min-h-14 items-start gap-3 border-b px-4 py-4 lg:px-6 transition-[background-color,box-shadow] duration-1000",
                !first.has(keyOf(row)) &&
                  "starting:bg-[oklch(0.94_0.05_240)] starting:shadow-[inset_4px_0_0_oklch(0.62_0.17_250)] dark:starting:bg-[oklch(0.34_0.07_250)]",
              )}
            >
              <span className="min-w-0 flex-1 leading-snug break-words">
                <span
                  className={cn(
                    "block font-medium tabular-nums",
                    row.count > 9 ? "pl-9.5 -indent-9.5" : "pl-7 -indent-7",
                  )}
                >
                  {name}
                </span>
                {row.bundleSkuId === null ? null : (
                  <span className="mt-2 block space-y-1 pl-7 text-sm text-muted-foreground">
                    {row.last
                      .toSorted((a, b) => nameOf(copy, a).localeCompare(nameOf(copy, b)))
                      .map((part) => (
                        <span key={part.id} className="block">
                          {part.quantity === 1 ? nameOf(copy, part) : `${part.quantity} × ${nameOf(copy, part)}`}
                        </span>
                      ))}
                  </span>
                )}
                {line === undefined || line.note === null ? null : (
                  <span className="block pl-7 text-sm text-muted-foreground">
                    {words === null ? line.note : `${words.notePrefix} ${line.note}`}
                  </span>
                )}
              </span>
              <span className="leading-snug font-semibold tabular-nums">{formatAmount(row.net)}</span>
              {voidable ? (
                <Button
                  variant="ghost"
                  className="-my-3 min-w-12 px-0"
                  aria-label={`Void ${name}`}
                  onClick={() => setVoiding({ name, row })}
                >
                  <span className={CHIP}>
                    <Ban aria-hidden className="size-4" />
                    Void
                  </span>
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>
      <div className="space-y-5 border-t px-4 py-5 lg:px-6 md:max-lg:portrait:col-start-2 md:max-lg:portrait:row-span-2 md:max-lg:portrait:row-start-1 md:max-lg:portrait:overflow-y-auto md:max-lg:portrait:space-y-3 md:max-lg:portrait:py-3 md:max-lg:portrait:border-t-0 md:max-lg:portrait:border-l">
        <div className="space-y-1">
          <p>
            <span className="sr-only">Total {formatAmount(totalOf(order))}</span>
            <span aria-hidden className="flex items-baseline justify-between gap-3">
              <span className="text-lg font-medium text-muted-foreground">{overpaid ? "Overpaid" : "Total"}</span>
              <span className={cn("text-3xl font-semibold tracking-tight tabular-nums", overpaid && "text-warning")}>
                {formatAmount(overpaid ? -due : totalOf(order))}
              </span>
            </span>
          </p>
          {order.paid === 0 ? null : (
            <p className="text-sm text-muted-foreground tabular-nums">
              {overpaid ? (
                <>
                  <span className="sr-only">Overpaid by {formatAmount(-due)}. </span>
                  Paid {formatAmount(order.paid)}, order total {formatAmount(totalOf(order))}
                </>
              ) : (
                `Paid ${formatAmount(order.paid)}, due ${formatAmount(due)}`
              )}
            </p>
          )}
        </div>
        {refused !== undefined ? (
          <>
            <Alert variant="warning" role="alert" className="font-medium">
              {refused.refusal.message}
            </Alert>
            {refused.screen === undefined ? null : (
              <Button variant="outline" className="w-full" onClick={() => onOpenScreen(refused.name)}>
                <ArrowUpRight aria-hidden className="size-4" />
                Open in {refused.screen.label}
              </Button>
            )}
            {order.voided || due <= 0 ? null : (
              <Button className="w-full" disabled>
                <Banknote aria-hidden className="size-5" />
                Pay
              </Button>
            )}
          </>
        ) : order.voided ? (
          <p className="text-sm">{words?.voided ?? "This order is void."}</p>
        ) : due <= 0 ? null : order.closed ? (
          <p className="text-sm">
            {words?.paid ?? "This order is paid. Added items go on a linked order, to pay once they are sent."}
          </p>
        ) : cashTender(copy) === null ? (
          <Alert variant="warning" role="alert">
            No cash tender type yet, so no payment can be taken. Ask a manager to add one.
          </Alert>
        ) : (
          <TerminalAmountForm
            key={`${order.id} ${order.version}`}
            label="Cash received"
            action="Pay"
            icon={<Banknote aria-hidden className="size-5" />}
            suggestions={cashSuggestions(due)}
            due={due}
            pending={queue.isPending}
            problem={<Problem problem={queue.problem} actions={["cash.pay"]} />}
            onEdit={queue.clearProblem}
            onSubmit={(tendered) =>
              queue.mutate(
                { type: "cash.pay", orderId: order.id, tendered },
                { onSuccess: (till) => onPaid(changeOf(till)) },
              )
            }
          />
        )}
      </div>
      {voiding === null ? null : (
        <TouchDialog
          title={
            voiding.row === null
              ? `Void order ${order.number}?`
              : `Void ${voiding.row.count > 1 ? "1 of " : ""}${voiding.name}?`
          }
          onClose={keep}
        >
          <p>
            {voiding.row === null
              ? `This voids the whole order, ${formatAmount(totalOf(order))}. It cannot be undone.`
              : voiding.row.count > 1
                ? `This takes one off the order and leaves ${voiding.row.count - 1}. It cannot be undone.`
                : "This takes it off the order. It cannot be undone."}
          </p>
          <TerminalVoidForm
            action={voiding.row === null ? "Void order" : "Void line"}
            keepLabel={voiding.row === null ? "Keep order" : "Keep line"}
            pending={queue.isPending}
            problem={<Problem problem={queue.problem} actions={["line.void", "order.void"]} />}
            onCancel={keep}
            onSubmit={(reason) => {
              if (voiding.row !== null) voidLines(voiding.row.last, reason);
              else queue.mutate({ type: "order.void", orderId: order.id, reason }, { onSuccess: onVoided });
            }}
          />
        </TouchDialog>
      )}
    </div>
  );
}
