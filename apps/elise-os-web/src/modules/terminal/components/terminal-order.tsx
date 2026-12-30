import type { TerminalCopy } from "@repo/contracts";

import type { TerminalQueue } from "../hooks/use-terminal-actions.ts";
import { cashTender, changeOf } from "../utils/terminal-actions.ts";
import { skuName, tillItems } from "../utils/terminal-catalogue.ts";
import { formatAmount } from "../utils/terminal-money.ts";
import { dueOf, totalOf, type TillLine, type TillOrder } from "../utils/terminal-view.ts";
import { TerminalAmountForm } from "./terminal-amount-form.tsx";
import { TerminalItems } from "./terminal-items.tsx";

export type TerminalOrderProps = {
  readonly copy: TerminalCopy;
  readonly order: TillOrder;
  readonly queue: TerminalQueue;
  readonly onPaid: (change: number) => void;
};

// -----
// A share split off a line by amount holds no units (ADR 0018).
// -----
const lineName = (copy: TerminalCopy, { skuId, quantity, modifierSkuIds }: TillLine) => {
  const name = [skuName(copy, skuId), ...modifierSkuIds.map((id) => skuName(copy, id))].join(" + ");
  return quantity === 0 ? `Share of ${name}` : `${quantity} × ${name}`;
};

export function TerminalOrder({ copy, order, queue, onPaid }: TerminalOrderProps) {
  const due = dueOf(order);
  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold">Order {order.number}</h2>
      <ul className="space-y-1">
        {order.lines
          .filter((line) => line.status === "active")
          .map((line) => (
            <li key={line.id} className="flex justify-between gap-4">
              <span>{lineName(copy, line)}</span>
              <span className="font-mono">{formatAmount(line.net)}</span>
            </li>
          ))}
      </ul>
      <p className="text-xl font-bold">Total {formatAmount(totalOf(order))}</p>
      {order.paid === 0 ? null : (
        <p className="text-xl">
          Paid {formatAmount(order.paid)}, due {formatAmount(due)}
        </p>
      )}
      <TerminalItems
        items={tillItems(copy, order, Date.now())}
        names={(skuId) => skuName(copy, skuId)}
        pending={queue.isPending}
        onAdd={(skuId, choiceIds) => queue.mutate({ type: "item.add", orderId: order.id, skuId, choiceIds })}
      />
      {due <= 0 ? null : cashTender(copy) === null ? (
        <p role="alert">No cash tender type yet, so no payment can be taken. Ask a manager to add one.</p>
      ) : (
        <TerminalAmountForm
          key={`${order.id} ${order.version}`}
          label="Cash received"
          action="Pay"
          pending={queue.isPending}
          onSubmit={(tendered) =>
            queue.mutate(
              { type: "cash.pay", orderId: order.id, tendered },
              { onSuccess: (till) => onPaid(changeOf(till)) },
            )
          }
        />
      )}
    </div>
  );
}
