import type { TerminalCopy } from "@repo/contracts";
import { ArrowLeftRight, ArrowUpRight, Ban, Banknote, Layers, ReceiptText } from "lucide-react";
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
import type { TillAction } from "../utils/terminal-actions.ts";
import { skuName } from "../utils/terminal-catalogue.ts";
import { type LineRow, lineRows } from "../utils/terminal-lines.ts";
import { formatAmount } from "../utils/terminal-money.ts";
import { modulesOn, orderWordsOf } from "../utils/terminal-module-set.ts";
import { paymentRefusalOf } from "../utils/terminal-payment-check.ts";
import { dueOf, totalOf } from "../utils/terminal-view.ts";
import { TerminalMoveLines } from "./terminal-move-lines.tsx";
import { TerminalPayOrders } from "./terminal-pay-orders.tsx";
import { TerminalPaySheet } from "./terminal-pay-sheet.tsx";
import { TerminalPay } from "./terminal-pay.tsx";
import { TerminalVoidForm } from "./terminal-void-form.tsx";

export type TerminalOrderProps = {
  readonly copy: TerminalCopy;
  readonly order: TillOrder;
  // -----
  // Every order of the till, to pick those one payment takes with this one.
  // -----
  readonly orders: readonly TillOrder[];
  readonly titleOf: (order: TillOrder) => string;
  readonly queue: TerminalQueue;
  readonly onOpenScreen: (module: string) => void;
  readonly onPaid: (change: number | null, numbers: readonly string[]) => void;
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

export function TerminalOrder(props: TerminalOrderProps) {
  const { copy, order, orders, titleOf, queue, onOpenScreen, onPaid, onVoided } = props;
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
  const [moving, setMoving] = useState(false);
  const closeMoving = () => {
    queue.clearProblem();
    setMoving(false);
  };
  const targets = orders.filter((each) => each.id !== order.id && !each.voided && !each.closed);
  const run = ([action, ...rest]: readonly TillAction[]) => {
    if (action === undefined) {
      closeMoving();
      return;
    }
    queue.mutate(action, { onSuccess: () => run(rest) });
  };
  const [picked, setPicked] = useState<readonly string[]>([]);
  const [picking, setPicking] = useState(false);
  const payable = refused === undefined && !order.voided && !order.closed && due > 0 && copy.tenderTypes.length > 0;
  const others = payable
    ? orders.filter((each) => each.id !== order.id && !each.voided && !each.closed && dueOf(each) > 0)
    : [];
  const joined = others.filter((each) => picked.includes(each.id));
  const paying = [order, ...joined];
  const joinedDue = paying.reduce((sum, each) => sum + dueOf(each), 0);
  // -----
  // A joined order its module refuses holds back the whole payment, by name.
  // -----
  const [held] = joined.flatMap((each) => {
    const refusal = paymentRefusalOf(modules, copy, each);
    return refusal === null ? [] : [`${each.number}: ${refusal.message}`];
  });
  const total = joined.length > 0 ? joinedDue : overpaid ? -due : totalOf(order);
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
          {voidable && rows.length > 0 ? (
            <Button variant="ghost" className="px-0" aria-label="Split or move" onClick={() => setMoving(true)}>
              <span className={CHIP}>
                <ArrowLeftRight aria-hidden className="size-4" />
                Move
              </span>
            </Button>
          ) : null}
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
          <div className="flex items-center gap-3">
            <p className="sr-only">Total {formatAmount(joined.length > 0 ? joinedDue : totalOf(order))}</p>
            <span aria-hidden className="text-lg font-medium text-muted-foreground">
              {overpaid ? "Overpaid" : "Total"}
            </span>
            {others.length === 0 ? null : (
              <Button variant="ghost" className="-my-1.5 px-0" onClick={() => setPicking(true)}>
                <span className={CHIP}>
                  <Layers aria-hidden className="size-4" />
                  {joined.length === 0 ? "Add orders" : `${paying.length} orders`}
                </span>
              </Button>
            )}
            <span
              aria-hidden
              className={cn(
                "flex-1 text-right text-3xl font-semibold tracking-tight tabular-nums",
                overpaid && "text-warning",
              )}
            >
              {formatAmount(total)}
            </span>
          </div>
          {order.paid === 0 || joined.length > 0 ? null : (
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
        ) : copy.tenderTypes.length === 0 ? (
          <Alert variant="warning" role="alert">
            No tender type yet, so no payment can be taken. Ask a manager to add one.
          </Alert>
        ) : held !== undefined ? (
          <>
            <Alert variant="warning" role="alert" className="font-medium">
              {held}
            </Alert>
            <Button className="w-full" disabled>
              <Banknote aria-hidden className="size-5" />
              Pay
            </Button>
          </>
        ) : (
          <TerminalPaySheet key={order.id} due={joinedDue} onClose={queue.clearProblem}>
            <TerminalPay
              key={order.version}
              tenders={copy.tenderTypes}
              orderIds={paying.map((each) => each.id)}
              due={joinedDue}
              queue={queue}
              onPaid={(change) => {
                onPaid(
                  change,
                  paying.map((each) => each.number),
                );
              }}
            />
          </TerminalPaySheet>
        )}
      </div>
      {!moving || !voidable ? null : (
        <TerminalMoveLines
          order={order}
          rows={rows}
          targets={targets}
          nameOf={(row) => rowName(copy, row)}
          titleOf={titleOf}
          pending={queue.isPending}
          problem={<Problem problem={queue.problem} actions={["line.split", "line.move"]} />}
          onRun={run}
          onEdit={queue.clearProblem}
          onClose={closeMoving}
        />
      )}
      {!picking ? null : (
        <TerminalPayOrders
          order={order}
          others={others}
          picked={picked}
          titleOf={titleOf}
          onPick={(orderIds) => {
            queue.clearProblem();
            setPicked(orderIds);
          }}
          onClose={() => setPicking(false)}
        />
      )}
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
