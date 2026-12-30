import type { TerminalCopy } from "@repo/contracts";

import { isRoundOver } from "@repo/golf";

import { GolfBagTagForm, GolfCaddieSelect, GolfRound } from "#/modules/golf";

import type { TerminalQueue } from "../hooks/use-terminal-actions.ts";
import { cashTender, changeOf } from "../utils/terminal-actions.ts";
import { skuName } from "../utils/terminal-catalogue.ts";
import { formatAmount } from "../utils/terminal-money.ts";
import { dueOf, totalOf, type TillLine, type TillOrder } from "../utils/terminal-view.ts";
import { TerminalAmountForm } from "./terminal-amount-form.tsx";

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

// -----
// The exact amount, then the next whole notes above it, in hundredths.
// -----
const cashSuggestions = (due: number) => [
  ...new Set([due, ...[10_000, 50_000, 100_000].map((note) => due + ((note - (due % note)) % note))]),
];

export function TerminalOrder({ copy, order, queue, onPaid }: TerminalOrderProps) {
  const due = dueOf(order);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-b border-dashed p-5">
        <h2 className="text-xl font-semibold">Order {order.number}</h2>
        {order.passport === null ? null : (
          <p className="break-all text-sm">
            Passport {order.passport.number} · Paper serial {order.passport.paperSerial}
          </p>
        )}
        {order.passport === null || copy.golf === null ? null : (
          <GolfCaddieSelect
            caddies={copy.golf.caddies}
            value={order.passport.caddieId ?? ""}
            disabled={queue.isPending || isRoundOver(order.passport.state)}
            onChange={(caddieId) => {
              if (caddieId !== "") queue.mutate({ type: "passport.set_caddie", orderId: order.id, caddieId });
            }}
          />
        )}
        {order.passport === null ? null : (
          <GolfRound
            state={order.passport.state}
            holesPlayed={order.passport.holesPlayed}
            rating={order.passport.rating}
            pending={queue.isPending}
            onMark={(body) => queue.mutate({ type: "passport.set_round", orderId: order.id, body })}
            onRate={(rating) => queue.mutate({ type: "passport.set_rating", orderId: order.id, rating })}
          />
        )}
        {order.externalId === null ? null : (
          <p className="break-all text-sm">
            {order.passport === null ? "External ID" : "Bag tag"} {order.externalId}
          </p>
        )}
        {order.passport === null ? null : (
          <GolfBagTagForm
            key={order.externalId}
            bagTag={order.externalId ?? ""}
            pending={queue.isPending}
            onSave={(bagTag) => queue.mutate({ type: "passport.tag", orderId: order.id, bagTag })}
          />
        )}
      </div>
      <ul className="min-h-24 flex-1 overflow-y-auto px-5">
        {order.lines
          .filter((line) => line.status === "active")
          .map((line) => (
            <li key={line.id} className="flex justify-between gap-4 border-b border-dashed py-3 text-sm">
              <span>{lineName(copy, line)}</span>
              <span className="font-semibold tabular-nums">{formatAmount(line.net)}</span>
            </li>
          ))}
      </ul>
      <div className="space-y-3 border-t border-dashed p-5">
        <p className="text-2xl font-semibold tabular-nums">Total {formatAmount(totalOf(order))}</p>
        {order.paid === 0 ? null : (
          <p className="tabular-nums">
            Paid {formatAmount(order.paid)}, due {formatAmount(due)}
          </p>
        )}
        {order.voided ? (
          <p className="text-sm">This passport is void. End its round to free the bag tag.</p>
        ) : due <= 0 ? null : order.closed ? (
          <p className="text-sm">This passport is paid. Added items go on a linked order, to pay once they are sent.</p>
        ) : cashTender(copy) === null ? (
          <p role="alert">No cash tender type yet, so no payment can be taken. Ask a manager to add one.</p>
        ) : (
          <TerminalAmountForm
            key={`${order.id} ${order.version}`}
            label="Cash received"
            action="Pay"
            suggestions={cashSuggestions(due)}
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
    </div>
  );
}
