import type { TerminalCopy } from "@repo/contracts";
import { Ban, Check, Lock, Plus, ReceiptText, ShoppingBasket, UserPlus } from "lucide-react";
import { type ReactNode, useState } from "react";

import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Empty } from "#/components/ui/empty";
import { Problem } from "#/components/ui/problem";
import { SearchInput } from "#/components/ui/search-input";
import { cn } from "#/lib/cn";
import type { ModuleQueue, OrderParts, TillOrder } from "#/modules/shared";

import type { TerminalQueue } from "../hooks/use-terminal-actions.ts";
import { useTerminalDevice } from "../hooks/use-terminal-device.ts";
import { newId } from "../utils/terminal-actions.ts";
import { skuName, tillItems } from "../utils/terminal-catalogue.ts";
import { modulesOn, orderWordsOf } from "../utils/terminal-module-set.ts";
import { formatAmount } from "../utils/terminal-money.ts";
import { orderPrices } from "../utils/terminal-pricing.ts";
import { dueOf } from "../utils/terminal-view.ts";
import { TerminalAddQuestion } from "./terminal-add-question.tsx";
import { TerminalItems } from "./terminal-items.tsx";
import { TerminalNewCustomer } from "./terminal-new-customer.tsx";
import { TerminalNewOrder } from "./terminal-new-order.tsx";
import { TerminalOrder } from "./terminal-order.tsx";
import { TerminalScreen } from "./terminal-screen.tsx";

export type TerminalOrdersProps = {
  readonly copy: TerminalCopy;
  readonly orders: readonly TillOrder[];
  readonly parts: OrderParts;
  readonly queue: TerminalQueue;
  readonly moduleQueue: ModuleQueue;
  // -----
  // What to ask before an item is added to an order, or null.
  // -----
  readonly questionBefore: (orderId: string, skuId: string) => string | null;
  readonly account: ReactNode;
  readonly onEndShift: () => void;
};

const unitsOf = (order: TillOrder, skuId?: string) =>
  order.lines
    .filter((line) => line.status === "active" && (skuId === undefined || line.skuId === skuId))
    .reduce((sum, line) => sum + line.quantity, 0);

// -----
// What an order's card says is owed, in a word once nothing is.
// -----
const owedOn = (order: TillOrder) => {
  if (order.voided) return "Void";
  if (dueOf(order) < 0) return "Overpaid";
  return order.paid > 0 && dueOf(order) === 0 ? "Paid" : formatAmount(dueOf(order));
};

// -----
// A button of the top bar keeps its size, so the sync status takes what is left.
// -----
const TOOL = "shrink-0 whitespace-nowrap px-3 text-[15px]";

// -----
// The open screen's tab is told by its darker text and the line under it.
// -----
const TAB = `${TOOL} relative aria-[current=page]:text-foreground aria-[current=page]:after:absolute aria-[current=page]:after:inset-x-3 aria-[current=page]:after:bottom-1 aria-[current=page]:after:h-0.5 aria-[current=page]:after:rounded-full aria-[current=page]:after:bg-primary`;

export function TerminalOrders(props: TerminalOrdersProps) {
  const { copy, orders, parts, queue, moduleQueue, questionBefore, account, onEndShift } = props;
  // -----
  // An item held until the cashier answers a module's question about it.
  // -----
  const [unanswered, setUnanswered] = useState<{ readonly question: string; readonly add: () => void } | null>(null);
  const { modules } = useTerminalDevice();
  const on = modulesOn(modules, copy);
  const [chosen, setChosen] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [asking, setAsking] = useState(false);
  const [paid, setPaid] = useState<{ readonly title: string; readonly change: number | null } | null>(null);
  // -----
  // The module whose screen is open, and the order it was opened on. It is looked
  // up among the modules that are on, so the screen of one switched off closes.
  // -----
  const [shown, setShown] = useState<{ readonly module: string; readonly orderId: string | null } | null>(null);
  const screens = on.flatMap(([name, { screen }]) => (screen === undefined ? [] : [{ name, ...screen }]));
  const full = screens.find((each) => each.name === shown?.module);
  const listedBy = (each: TillOrder) => on.flatMap(([, module]) => module.search?.(each) ?? []);
  const order = orders.find((each) => each.id === chosen);
  // -----
  // The unpaid order that takes what is added to this one once it is paid.
  // -----
  const linked = orders.find((each) => each.linkedOrderId === chosen && !each.closed);
  const nameOf = (each: TillOrder) =>
    copy.customers.find((customer) => customer.id === each.customerId)?.name ?? "Walk-in";
  // -----
  // Many orders are walk-ins, so one is told by its number and not by a name.
  // -----
  const titleOf = (each: TillOrder) => (each.customerId === null ? (each.externalId ?? each.number) : nameOf(each));
  const wanted = search.trim().toLowerCase();
  const found = orders.filter((each) =>
    `${each.number} ${nameOf(each)} ${each.externalId ?? ""} ${listedBy(each).join(" ")}`
      .toLowerCase()
      .includes(wanted),
  );
  const choose = (orderId: string | null) => {
    queue.clearProblem();
    setPaid(null);
    setChosen(orderId);
  };
  const show = (next: typeof shown) => {
    queue.clearProblem();
    setShown(next);
  };
  const ask = (open: boolean) => {
    queue.clearProblem();
    setAsking(open);
  };
  const newCustomer = (onAdded: (partyId: string) => void) => <TerminalNewCustomer queue={queue} onAdded={onAdded} />;
  const chargeOf = (orderId: string, skuId: string) => {
    const held = orders.find((each) => each.id === orderId);
    const price = held === undefined ? null : orderPrices(copy, held, Date.now()).price(skuId);
    return price === null ? null : `${skuName(copy, skuId)} ${formatAmount(price.unitPrice)}`;
  };
  // -----
  // Selling, and one tab for each module screen. A tenant with no module screen
  // has no tabs.
  // -----
  const tabs =
    screens.length === 0 ? null : (
      <nav aria-label="Screens" className="flex gap-1">
        <Button
          variant="ghost"
          className={TAB}
          aria-current={full === undefined ? "page" : undefined}
          onClick={() => show(null)}
        >
          Sell
        </Button>
        {screens.map(({ name, label }) => (
          <Button
            key={name}
            variant="ghost"
            className={TAB}
            aria-current={full?.name === name ? "page" : undefined}
            onClick={() => show({ module: name, orderId: null })}
          >
            {label}
          </Button>
        ))}
      </nav>
    );
  const openOrder = (customerId: string | null, externalId: string) => {
    const orderId = newId();
    setSearch("");
    queue.mutate(
      { type: "order.open", orderId, customerId, externalId },
      {
        onSuccess: () => {
          setAsking(false);
          choose(orderId);
        },
      },
    );
  };

  if (full !== undefined) {
    return (
      <TerminalScreen account={account} toolbar={tabs}>
        <div className="min-h-0 flex-1 overflow-y-auto p-4 lg:overflow-hidden">
          <full.Screen
            key={`${full.name} ${shown?.orderId}`}
            copy={copy}
            orders={orders}
            parts={parts}
            queue={moduleQueue}
            newId={newId}
            newCustomer={newCustomer}
            charge={chargeOf}
            orderId={shown?.orderId ?? null}
            onOpenOrder={(orderId) => {
              setSearch("");
              choose(orderId);
              setShown(null);
            }}
          />
        </div>
      </TerminalScreen>
    );
  }

  return (
    <TerminalScreen
      account={account}
      panel
      toolbar={
        <>
          {tabs}
          {tabs === null ? null : <span aria-hidden className="h-5 w-px shrink-0 bg-border max-md:hidden" />}
          <Button
            variant="ghost"
            className={cn(TOOL, "min-w-12 text-foreground")}
            disabled={queue.isPending}
            onClick={() => openOrder(null, "")}
          >
            <Plus aria-hidden className="size-4" />
            <span className="max-sm:sr-only">New order</span>
          </Button>
          <Button variant="ghost" className={cn(TOOL, "min-w-12")} onClick={() => ask(true)}>
            <UserPlus aria-hidden className="size-4" />
            <span className="max-md:sr-only">Order for customer</span>
          </Button>
        </>
      }
    >
      <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto lg:contents">
        <div className="contents min-h-0 lg:row-start-2 lg:grid lg:grid-cols-[16.5rem_minmax(0,1fr)] xl:grid-cols-[18rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)] lg:gap-x-4 lg:pr-4">
          <section
            aria-label="Orders"
            className={cn(
              "flex min-h-0 shrink-0 flex-col gap-3 p-4 lg:pr-0",
              order !== undefined && !order.voided && "max-lg:order-last",
            )}
          >
            <h2 className="sr-only">Orders</h2>
            <SearchInput aria-label="Find order" placeholder="Find order" value={search} onValueChange={setSearch} />
            {asking ? null : <Problem problem={queue.problem} actions={["order.open"]} />}
            {wanted && found.length === 0 ? (
              <div className="space-y-2">
                <p className="text-muted-foreground">No order matches “{search.trim()}”.</p>
                <Button variant="outline" className="w-full" onClick={() => setSearch("")}>
                  Show all orders
                </Button>
              </div>
            ) : null}
            <ul className="-mx-1 min-h-0 flex-1 space-y-3 overflow-y-auto p-1">
              {found.map((each) => (
                <li key={each.id}>
                  <button
                    type="button"
                    aria-label={
                      dueOf(each) < 0
                        ? `${each.number} · ${owedOn(each)} ${formatAmount(-dueOf(each))}`
                        : `${each.number} · ${formatAmount(dueOf(each))}`
                    }
                    aria-describedby={`tag-${each.id} order-${each.id}`}
                    aria-pressed={each.id === chosen}
                    className={cn(
                      "grid w-full grid-cols-[minmax(0,1fr)] gap-2 rounded-xl border bg-card p-4 text-left shadow-control active:bg-muted focus-visible:outline-2 focus-visible:outline-ring",
                      each.id === chosen && "border-primary bg-card dark:bg-secondary",
                    )}
                    onClick={() => choose(each.id)}
                  >
                    {orderWordsOf(on, each)?.cardLabel === undefined ? null : (
                      <Badge id={`tag-${each.id}`} variant="neutral" className="justify-self-start px-2 py-0 text-xs">
                        {orderWordsOf(on, each)?.cardLabel}
                      </Badge>
                    )}
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="line-clamp-2 min-w-0 text-[17px] leading-snug font-semibold break-words tabular-nums">
                        {titleOf(each)}
                      </span>
                      {!each.voided && dueOf(each) < 0 ? (
                        <Badge variant="warning" className="px-2 py-0">
                          {owedOn(each)}
                        </Badge>
                      ) : dueOf(each) > 0 ? (
                        <span className="shrink-0 text-[17px] font-semibold tabular-nums">{owedOn(each)}</span>
                      ) : (
                        <span className="shrink-0 text-sm font-medium text-muted-foreground tabular-nums">
                          {owedOn(each)}
                        </span>
                      )}
                    </span>
                    <span
                      id={`order-${each.id}`}
                      className="flex items-baseline justify-between gap-3 text-sm text-muted-foreground"
                    >
                      <span className="min-w-0 flex-1 truncate tabular-nums">
                        {[
                          nameOf(each),
                          each.externalId,
                          each.number,
                          ...(orderWordsOf(on, each)?.hidesSearch ? [] : listedBy(each)),
                        ]
                          .filter((text) => text !== null && text !== titleOf(each))
                          .join(" · ")}
                      </span>
                      <span className="shrink-0">{unitsOf(each) === 1 ? "1 item" : `${unitsOf(each)} items`}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <Button variant="outline" className="text-[15px]" onClick={onEndShift}>
              <Lock aria-hidden className="size-4" />
              Close shift
            </Button>
          </section>
          <section aria-label="Items" className="flex min-h-0 shrink-0 flex-col gap-3 p-4 lg:px-0 lg:pb-0">
            <h2 className="sr-only">Items</h2>
            <Problem problem={queue.problem} actions={["item.add"]} />
            {order === undefined ? (
              <div className="flex flex-col items-center justify-center lg:flex-1 lg:pb-6">
                <Empty icon={ShoppingBasket} className="pb-5">
                  Choose an order, or open a new one, to add items.
                </Empty>
                <Button className="min-h-14 px-8" disabled={queue.isPending} onClick={() => openOrder(null, "")}>
                  Open new order
                </Button>
              </div>
            ) : order.voided ? (
              <Empty icon={Ban} className="lg:flex-1">
                A void order takes no items.
              </Empty>
            ) : (
              <>
                {order.closed ? (
                  <div className="flex min-h-12 items-center gap-2 rounded-xl bg-muted pl-3 text-sm font-medium">
                    <p aria-live="polite" className="flex-1 py-3">
                      {linked === undefined
                        ? "Paid. New items go on a linked order."
                        : `Paid. New items go on ${linked.number}, now ${formatAmount(dueOf(linked))}.`}
                    </p>
                    {linked === undefined ? null : (
                      <Button variant="ghost" className="px-3 text-foreground" onClick={() => choose(linked.id)}>
                        <span className="rounded-lg border border-foreground/20 bg-card px-2.5 py-1.5 text-sm">
                          View order
                        </span>
                      </Button>
                    )}
                  </div>
                ) : null}
                <TerminalItems
                  key={order.id}
                  categories={copy.catalogue.categories}
                  items={tillItems(copy, order, Date.now())}
                  names={(skuId) => skuName(copy, skuId)}
                  sold={(skuId) =>
                    unitsOf(order, skuId) + (order.closed && linked !== undefined ? unitsOf(linked, skuId) : 0)
                  }
                  pending={queue.isPending}
                  noteLabel={orderWordsOf(on, order)?.noteLabel ?? null}
                  onAdd={(skuId, choiceIds, note) => {
                    const add = () => queue.mutate({ type: "item.add", orderId: order.id, skuId, choiceIds, note });
                    const question = questionBefore(order.id, skuId);
                    if (question === null) add();
                    else setUnanswered({ question, add });
                  }}
                />
              </>
            )}
          </section>
        </div>
        <aside
          className={cn(
            "flex min-h-0 shrink-0 flex-col border-t bg-card lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:border-t-0 lg:border-l",
            // -----
            // On a portrait tablet the panel has one height, so the items keep
            // their rows, and it stays on screen while they scroll.
            // -----
            (order !== undefined || paid !== null) &&
              "max-lg:order-first max-lg:border-b md:max-lg:portrait:sticky md:max-lg:portrait:top-0 md:max-lg:portrait:z-10 md:max-lg:portrait:h-90",
          )}
        >
          {paid === null ? null : (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-5 text-center">
              <span aria-hidden className="grid size-12 place-items-center rounded-full bg-muted">
                <Check className="size-5" />
              </span>
              <p className="text-lg font-semibold">{paid.title}</p>
              {paid.change === null ? null : (
                <p role="status">
                  <span className="sr-only">Change {formatAmount(paid.change)}</span>
                  <span aria-hidden className="block text-lg font-medium text-muted-foreground">
                    Change
                  </span>
                  <span aria-hidden className="block text-5xl font-semibold tracking-tight tabular-nums">
                    {formatAmount(paid.change)}
                  </span>
                </p>
              )}
              <Button variant="outline" className="mt-3 min-h-14 w-full max-w-xs" onClick={() => setPaid(null)}>
                Done
              </Button>
            </div>
          )}
          {order === undefined ? (
            <div className={cn("flex flex-col gap-2 p-5", paid === null && "flex-1")}>
              {paid === null ? (
                <Empty icon={ReceiptText} className="flex-1">
                  No order selected.
                </Empty>
              ) : null}
              <Problem problem={queue.problem} actions={["order.pay", "line.void", "order.void"]} />
            </div>
          ) : (
            <TerminalOrder
              key={order.id}
              copy={copy}
              order={order}
              orders={orders}
              titleOf={titleOf}
              queue={queue}
              onOpenScreen={(module) => show({ module, orderId: order.id })}
              onPaid={(given, numbers) => {
                setChosen(null);
                const named = numbers.length === 1 ? "Order" : "Orders";
                const verb = numbers.length === 1 ? "is" : "are";
                setPaid({ title: `${named} ${numbers.join(", ")} ${verb} paid.`, change: given });
              }}
              onVoided={() => choose(null)}
            />
          )}
        </aside>
      </div>
      {unanswered === null ? null : (
        <TerminalAddQuestion
          question={unanswered.question}
          pending={queue.isPending}
          onCancel={() => setUnanswered(null)}
          onConfirm={() => {
            setUnanswered(null);
            unanswered.add();
          }}
        />
      )}
      {asking ? (
        <TerminalNewOrder customers={copy.customers} queue={queue} onOpen={openOrder} onClose={() => ask(false)} />
      ) : null}
    </TerminalScreen>
  );
}
