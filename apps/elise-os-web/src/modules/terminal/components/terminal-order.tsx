import type { TerminalCopy } from "@repo/contracts";
import { useState } from "react";

import { Button } from "#/components/ui/button";

import { isRoundOver } from "@repo/golf";

import { GolfBagTagForm, GolfCaddieSelect, GolfLockerKey, GolfRound, passportOf } from "#/modules/golf";

import type { TerminalQueue } from "../hooks/use-terminal-actions.ts";
import { useTerminalDevice } from "../hooks/use-terminal-device.ts";
import { cashTender, changeOf } from "../utils/terminal-actions.ts";
import { skuName } from "../utils/terminal-catalogue.ts";
import { formatAmount } from "../utils/terminal-money.ts";
import { paymentRefusalOf } from "../utils/terminal-payment-check.ts";
import { dueOf, totalOf, type TillLine, type TillOrder } from "../utils/terminal-view.ts";
import { TerminalAmountForm } from "./terminal-amount-form.tsx";
import { TerminalVoidForm } from "./terminal-void-form.tsx";

export type TerminalOrderProps = {
  readonly copy: TerminalCopy;
  readonly order: TillOrder;
  readonly queue: TerminalQueue;
  readonly onPaid: (change: number) => void;
  readonly onVoided: () => void;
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

export function TerminalOrder({ copy, order, queue, onPaid, onVoided }: TerminalOrderProps) {
  const due = dueOf(order);
  const { modules } = useTerminalDevice();
  const refusal = paymentRefusalOf(modules, copy, order);
  const passport = passportOf(order);
  const orderId = order.id;
  const [voiding, setVoiding] = useState<string | null>(null);
  // -----
  // An order with any payment is never voided, nor are its lines (ADR 0018).
  // -----
  const voidable = order.paid === 0 && !order.voided;
  const keep = () => setVoiding(null);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-b border-dashed p-5">
        <h2 className="text-xl font-semibold">Order {order.number}</h2>
        {passport === null ? null : (
          <p className="break-all text-sm">
            Passport {passport.number} · Paper serial {passport.paperSerial}
          </p>
        )}
        {passport === null || copy.golf === null ? null : (
          <GolfCaddieSelect
            caddies={copy.golf.caddies}
            value={passport.caddieId ?? ""}
            disabled={queue.isPending || isRoundOver(passport.state)}
            onChange={(caddieId) => {
              if (caddieId !== "") queue.mutate({ type: "passport.set_caddie", orderId: order.id, caddieId });
            }}
          />
        )}
        {passport === null ? null : (
          <GolfRound
            state={passport.state}
            holes={passport.holes}
            holesPlayed={passport.holesPlayed}
            rating={passport.rating}
            pending={queue.isPending}
            onExtend={(holes) => queue.mutate({ type: "passport.extend_round", orderId, holes })}
            onMark={(body) => queue.mutate({ type: "passport.set_round", orderId: order.id, body })}
            onRate={(rating) => queue.mutate({ type: "passport.set_rating", orderId: order.id, rating })}
          />
        )}
        {order.externalId === null ? null : (
          <p className="break-all text-sm">
            {passport === null ? "External ID" : "Bag tag"} {order.externalId}
          </p>
        )}
        {passport === null ? null : (
          <GolfBagTagForm
            key={order.externalId}
            bagTag={order.externalId ?? ""}
            pending={queue.isPending}
            onSave={(bagTag) => queue.mutate({ type: "passport.tag", orderId: order.id, bagTag })}
          />
        )}
        {passport === null ? null : (
          <GolfLockerKey
            lockerKey={passport.lockerKey}
            pending={queue.isPending}
            onLend={(keyNumber) => queue.mutate({ type: "key.lend", orderId, keyNumber })}
            onReturn={() => queue.mutate({ type: "key.return", orderId })}
            onLose={() => queue.mutate({ type: "key.lose", orderId })}
          />
        )}
      </div>
      <ul className="min-h-24 flex-1 overflow-y-auto px-5">
        {order.lines
          .filter((line) => line.status === "active")
          .map((line) => (
            <li key={line.id} className="flex flex-wrap items-center gap-3 border-b border-dashed py-2 text-sm">
              <span className="min-w-0 flex-1 break-words">
                {lineName(copy, line)}
                {line.note === null ? null : (
                  <span className="block text-xs text-muted-foreground">
                    {passport === null ? line.note : `Slip ${line.note}`}
                  </span>
                )}
              </span>
              <span className="font-semibold tabular-nums">{formatAmount(line.net)}</span>
              {!voidable ? null : voiding === line.id ? (
                <TerminalVoidForm
                  action="Void line"
                  pending={queue.isPending}
                  onCancel={keep}
                  onSubmit={(reason) =>
                    queue.mutate({ type: "line.void", orderId: order.id, lineId: line.id, reason }, { onSuccess: keep })
                  }
                />
              ) : (
                <Button variant="ghost" aria-label={`Void ${lineName(copy, line)}`} onClick={() => setVoiding(line.id)}>
                  Void
                </Button>
              )}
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
        {refusal !== null ? (
          <p role="alert">{refusal.message}</p>
        ) : order.voided ? (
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
        {!voidable ? null : voiding === order.id ? (
          <TerminalVoidForm
            action="Void order"
            pending={queue.isPending}
            onCancel={keep}
            onSubmit={(reason) =>
              queue.mutate({ type: "order.void", orderId: order.id, reason }, { onSuccess: onVoided })
            }
          />
        ) : (
          <Button variant="ghost" className="w-full" onClick={() => setVoiding(order.id)}>
            Void order
          </Button>
        )}
      </div>
    </div>
  );
}
