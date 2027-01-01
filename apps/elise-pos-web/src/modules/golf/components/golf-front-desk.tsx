import { Plus, Ticket } from "lucide-react";
import { useState } from "react";

import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Empty } from "#/components/ui/empty";
import { SearchInput } from "#/components/ui/search-input";
import { cn } from "#/lib/cn";
import type { ScreenProps, TillOrder } from "#/modules/shared";

import { passportOf } from "../utils/golf-passport-actions.ts";
import type { GolfAction } from "../utils/golf-terminal.ts";
import { PASSPORT_WORDS, ROUND_STATE_WORDS } from "../utils/golf-words.ts";
import { GolfNewPassport } from "./golf-new-passport.tsx";
import { GolfPassportClosed, type LeftPassport } from "./golf-passport-closed.tsx";
import { GolfPassportDetail } from "./golf-passport-detail.tsx";

// -----
// What an action that can close a passport did, in words.
// -----
const doneBy = (action: GolfAction) => {
  if (action.type === "key.return") return "locker key is back";
  if (action.type === "key.lose") return "lost key is charged";
  if (action.type !== "passport.set_round") return "passport is done";
  if (action.body.state === "cancelled") return "round was cancelled";
  return action.body.state === "partial" ? "round ended early" : "round finished";
};

// -----
// A passport's linked order opens the passport it belongs to.
// -----
const passportOrderId = (orders: readonly TillOrder[], orderId: string | null): string | null => {
  const order = orders.find((each) => each.id === orderId);
  if (order === undefined || passportOf(order) !== null) return orderId;
  return passportOrderId(orders, order.linkedOrderId);
};

// -----
// Check-in and everything after it: the passports this terminal holds, one of
// them looked after, or a new one opened.
// -----
export function GolfFrontDesk(props: ScreenProps) {
  const { copy, orders, parts, queue, newId, newCustomer, charge, orderId, onOpenOrder } = props;
  const [chosen, setChosen] = useState(() => passportOrderId(orders, orderId));
  const [opening, setOpening] = useState(false);
  const [search, setSearch] = useState("");
  const [left, setLeft] = useState<LeftPassport | null>(null);
  const passports = orders.flatMap((order) => {
    const passport = passportOf(order);
    return passport === null ? [] : [{ order, passport }];
  });
  const playerOf = (order: TillOrder) =>
    copy.customers.find((customer) => customer.id === order.customerId)?.name ?? "Walk-in";
  const wanted = search.trim().toLowerCase();
  const found = passports.filter(({ order, passport }) =>
    `${order.externalId ?? ""} ${passport.number} ${passport.paperSerial} ${playerOf(order)}`
      .toLowerCase()
      .includes(wanted),
  );
  const shown = passports.find(({ order }) => order.id === chosen);
  const open = (next: boolean) => {
    queue.clearProblem();
    setOpening(next);
  };
  const lostSku = copy.golf?.lostKeySkuId ?? null;
  // -----
  // Kept before an action, as the passport may be gone once it is queued.
  // -----
  const remember = (action: GolfAction) => {
    if (shown === undefined) return;
    const { order, passport } = shown;
    setLeft({
      orderId: order.id,
      player: playerOf(order),
      done: `${playerOf(order)}’s ${doneBy(action)}`,
      state: action.type === "passport.set_round" ? action.body.state : passport.state,
      details: `Passport ${passport.number} · Paper serial ${passport.paperSerial} · Order ${order.number}`,
    });
  };

  return (
    <div className="grid gap-4 lg:h-full lg:min-h-0 lg:pr-[22rem] xl:pr-[26rem] lg:grid-cols-[15.5rem_minmax(0,1fr)] xl:grid-cols-[17rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
      <section aria-label="Passports" className="flex min-h-0 flex-col gap-3">
        <SearchInput
          aria-label="Find passport by tag, number, serial or player"
          placeholder="Tag, serial or player"
          value={search}
          onValueChange={setSearch}
        />
        {found.length === 0 ? (
          <Empty className="flex-1">
            {wanted === "" ? "No passports yet." : `No passport matches “${search.trim()}”.`}
          </Empty>
        ) : (
          <ul className="-mx-1 min-h-0 flex-1 space-y-3 overflow-y-auto p-1">
            {found.map(({ order, passport }) => (
              <li key={order.id}>
                <button
                  type="button"
                  aria-pressed={!opening && order.id === chosen}
                  className={cn(
                    "grid min-h-12 w-full grid-cols-[minmax(0,1fr)] gap-2 rounded-xl border bg-card p-4 text-left shadow-control active:bg-muted focus-visible:outline-2 focus-visible:outline-ring",
                    !opening && order.id === chosen && "border-primary bg-card dark:bg-secondary",
                  )}
                  onClick={() => {
                    open(false);
                    setChosen(order.id);
                  }}
                >
                  <Badge variant="neutral" className="justify-self-start px-2 py-0 text-xs">
                    {ROUND_STATE_WORDS[passport.state]}
                  </Badge>
                  <span className="line-clamp-2 text-[17px] leading-snug font-semibold break-words">
                    {playerOf(order)}
                  </span>
                  <span className="text-sm break-words text-muted-foreground tabular-nums">
                    {[order.externalId, passport.number].filter((text) => text !== null).join(" · ")}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <Button variant="outline" className="shrink-0 text-[15px]" onClick={() => open(true)}>
          <Plus aria-hidden className="size-4" />
          New passport
        </Button>
      </section>
      {opening ? (
        <section aria-label="New passport" className="flex min-h-0 flex-col gap-5">
          <h2 className="text-2xl font-semibold tracking-tight">New passport</h2>
          <GolfNewPassport
            copy={copy}
            parts={parts}
            queue={queue}
            newId={newId}
            newCustomer={newCustomer}
            onStarted={(started) => {
              setSearch("");
              setChosen(started);
              setOpening(false);
            }}
            onClose={() => open(false)}
          />
        </section>
      ) : shown === undefined && left !== null && left.orderId === chosen ? (
        <GolfPassportClosed passport={left} />
      ) : shown === undefined ? (
        <Empty icon={Ticket}>
          Choose a passport, or open a new one. A passport holds one player’s round, caddie, bag and locker.
        </Empty>
      ) : (
        <section aria-label="Passport" key={shown.order.id} className="-m-1 min-h-0 space-y-6 overflow-y-auto p-1">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-2xl font-semibold tracking-tight break-words">{playerOf(shown.order)}</h2>
                <Badge variant="neutral">{ROUND_STATE_WORDS[shown.passport.state]}</Badge>
              </div>
              <dl className="mt-4 flex flex-wrap gap-x-10 gap-y-3">
                {[
                  { term: "Passport", value: shown.passport.number },
                  { term: "Paper serial", value: shown.passport.paperSerial },
                  { term: "Order", value: shown.order.number },
                ].map(({ term, value }) => (
                  <div key={term} className="space-y-1">
                    <dt className="text-xs text-muted-foreground">{term}</dt>
                    <dd className="text-sm font-medium break-all tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
              {shown.order.voided ? <p className="text-sm font-medium">{PASSPORT_WORDS.voided}</p> : null}
            </div>
            <Button variant="outline" onClick={() => onOpenOrder(shown.order.id)}>
              View order
            </Button>
          </div>
          <GolfPassportDetail
            copy={copy}
            order={shown.order}
            passport={shown.passport}
            queue={queue}
            onAct={remember}
            lostCharge={
              lostSku === null || charge(shown.order.id, lostSku) === null
                ? null
                : `${charge(shown.order.id, lostSku)} to order ${shown.order.number}`
            }
          />
        </section>
      )}
    </div>
  );
}
