import type { TerminalCopy } from "@repo/contracts";
import { useState } from "react";

import { Alert } from "#/components/ui/alert";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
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
  [...new Set([due, ...[10_000, 50_000, 100_000].map((note) => due + ((note - (due % note)) % note))])].slice(0, 3);

// -----
// A row added or grown while the order is shown is brought into view.
// -----
const reveal = (element: HTMLElement | null) => element?.scrollIntoView({ block: "nearest" });
const keyOf = (row: LineRow) => `${row.key} ${row.count}`;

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
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-1 border-b border-dashed px-4 py-2">
        <div className="flex min-h-12 items-center gap-2">
          <h2 className="min-w-0 flex-1 text-lg font-semibold">Order {order.number}</h2>
          {paidUp ? <Badge variant="success">Paid</Badge> : null}
          {voidable ? (
            <Button
              variant="ghost"
              className="px-2 text-sm"
              onClick={() => setVoiding({ name: order.number, row: null })}
            >
              Void order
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
            <div key={name} className="space-y-1">
              <p className="text-xs break-words whitespace-pre-line text-muted-foreground">{line}</p>
              {screen === undefined || refused?.name === name ? null : (
                <Button variant="outline" className="w-full" onClick={() => onOpenScreen(name)}>
                  Open in {screen.label}
                </Button>
              )}
            </div>
          );
        })}
      </div>
      <ul className="min-h-24 flex-1 overflow-y-auto px-4">
        {rows.length > 0 || order.voided || order.closed ? null : (
          <li className="py-4 text-muted-foreground">Tap an item to add it.</li>
        )}
        {rows.map((row) => {
          const name = rowName(copy, row);
          const [line] = row.last;
          return (
            <li
              key={keyOf(row)}
              ref={reveal}
              className={cn(
                "flex min-h-12 items-center gap-2 border-b border-dashed pl-2 text-sm transition-[background-color,box-shadow] duration-1000",
                !first.has(keyOf(row)) &&
                  "starting:bg-[oklch(0.94_0.05_240)] starting:shadow-[inset_4px_0_0_oklch(0.62_0.17_250)] dark:starting:bg-[oklch(0.34_0.07_250)]",
              )}
            >
              <span className="min-w-0 flex-1 py-1 break-words">
                <span>{name}</span>
                {row.bundleSkuId === null ? null : (
                  <span className="block text-xs text-muted-foreground">
                    {row.last.map((part) => `${part.quantity} × ${nameOf(copy, part)}`).join(", ")}
                  </span>
                )}
                {line === undefined || line.note === null ? null : (
                  <span className="block text-xs text-muted-foreground">
                    {words === null ? line.note : `${words.notePrefix} ${line.note}`}
                  </span>
                )}
              </span>
              <span className="font-semibold tabular-nums">{formatAmount(row.net)}</span>
              {voidable ? (
                <Button
                  variant="ghost"
                  className="min-w-12 px-2 text-sm"
                  aria-label={`Void ${name}`}
                  onClick={() => setVoiding({ name, row })}
                >
                  Void
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>
      <div className="space-y-2 border-t border-dashed px-4 py-3">
        <p className="text-2xl font-semibold tabular-nums">Total {formatAmount(totalOf(order))}</p>
        {order.paid === 0 ? null : (
          <p className="tabular-nums">
            Paid {formatAmount(order.paid)}, due {formatAmount(due)}
          </p>
        )}
        {refused !== undefined ? (
          <>
            <Alert variant="warning" role="alert" className="font-medium">
              {refused.refusal.message}
            </Alert>
            {refused.screen === undefined ? null : (
              <Button variant="outline" className="w-full" onClick={() => onOpenScreen(refused.name)}>
                Open in {refused.screen.label}
              </Button>
            )}
            {order.voided || due <= 0 ? null : (
              <Button className="w-full" disabled>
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
          <TerminalVoidForm
            action={voiding.row === null ? "Void order" : "Void line"}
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
