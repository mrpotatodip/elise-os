import type { TerminalCopy } from "@repo/contracts";
import { Plus } from "lucide-react";
import { type ReactNode, useState } from "react";

import { Button } from "#/components/ui/button";
import { Problem } from "#/components/ui/problem";
import { SearchInput } from "#/components/ui/search-input";
import { cn } from "#/lib/cn";
import type { ModuleQueue, TillOrder } from "#/modules/shared";

import type { TerminalQueue } from "../hooks/use-terminal-actions.ts";
import { useTerminalDevice } from "../hooks/use-terminal-device.ts";
import { newId } from "../utils/terminal-actions.ts";
import { skuName, tillItems } from "../utils/terminal-catalogue.ts";
import { modulesOn, orderWordsOf } from "../utils/terminal-module-set.ts";
import { formatAmount } from "../utils/terminal-money.ts";
import { orderPrices } from "../utils/terminal-pricing.ts";
import { dueOf } from "../utils/terminal-view.ts";
import { TerminalItems } from "./terminal-items.tsx";
import { TerminalNewCustomer } from "./terminal-new-customer.tsx";
import { TerminalNewOrder } from "./terminal-new-order.tsx";
import { TerminalOrder } from "./terminal-order.tsx";
import { TerminalScreen } from "./terminal-screen.tsx";

export type TerminalOrdersProps = {
  readonly copy: TerminalCopy;
  readonly orders: readonly TillOrder[];
  readonly queue: TerminalQueue;
  readonly moduleQueue: ModuleQueue;
  readonly account: ReactNode;
  readonly problem: ReactNode;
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
  return order.paid > 0 && dueOf(order) <= 0 ? "Paid" : formatAmount(dueOf(order));
};

export function TerminalOrders(props: TerminalOrdersProps) {
  const { copy, orders, queue, moduleQueue, account, problem, onEndShift } = props;
  const { modules } = useTerminalDevice();
  const on = modulesOn(modules, copy);
  const [chosen, setChosen] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [asking, setAsking] = useState(false);
  const [change, setChange] = useState<number | null>(null);
  // -----
  // The module whose screen is open, and the order it was opened on. It is looked
  // up among the modules that are on, so the screen of one switched off closes.
  // -----
  const [shown, setShown] = useState<{ readonly module: string; readonly orderId: string | null } | null>(null);
  const screens = on.flatMap(([name, { screen }]) => (screen === undefined ? [] : [{ name, ...screen }]));
  const full = screens.find((each) => each.name === shown?.module);
  const listedBy = (each: TillOrder) => on.flatMap(([, module]) => module.search?.(each) ?? []);
  const order = orders.find((each) => each.id === chosen);
  const nameOf = (each: TillOrder) =>
    copy.customers.find((customer) => customer.id === each.customerId)?.name ?? "Walk-in";
  const wanted = search.trim().toLowerCase();
  const found = orders.filter((each) =>
    `${each.number} ${nameOf(each)} ${each.externalId ?? ""} ${listedBy(each).join(" ")}`
      .toLowerCase()
      .includes(wanted),
  );
  const choose = (orderId: string | null) => {
    queue.clearProblem();
    setChange(null);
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
      <nav aria-label="Screens" className="flex gap-2">
        <Button
          variant={full === undefined ? "primary" : "secondary"}
          aria-current={full === undefined ? "page" : undefined}
          onClick={() => show(null)}
        >
          Sell
        </Button>
        {screens.map(({ name, label }) => (
          <Button
            key={name}
            variant={full?.name === name ? "primary" : "secondary"}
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
      <TerminalScreen account={account} problem={problem} toolbar={tabs}>
        <div className="min-h-0 flex-1 overflow-y-auto p-4 lg:overflow-hidden">
          <full.Screen
            key={`${full.name} ${shown?.orderId}`}
            copy={copy}
            orders={orders}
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
      problem={problem}
      toolbar={
        <>
          {tabs}
          <SearchInput
            className="w-52"
            aria-label="Find order"
            placeholder="Find order"
            value={search}
            onValueChange={setSearch}
          />
          <Button variant="secondary" disabled={queue.isPending} onClick={() => openOrder(null, "")}>
            <Plus aria-hidden className="size-4" />
            New order
          </Button>
          <Button variant="secondary" onClick={() => ask(true)}>
            Order for customer
          </Button>
        </>
      }
    >
      <div className="grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-[16rem_minmax(0,1fr)_21rem] lg:overflow-hidden">
        <section aria-label="Open orders" className="flex min-h-0 flex-col gap-2 p-3">
          <h2 className="text-lg font-semibold">Open orders</h2>
          {asking ? null : <Problem problem={queue.problem} actions={["order.open"]} />}
          {wanted && found.length === 0 ? (
            <div className="space-y-2">
              <p className="text-muted-foreground">No order matches “{search.trim()}”.</p>
              <Button variant="secondary" className="w-full" onClick={() => setSearch("")}>
                Show all orders
              </Button>
            </div>
          ) : null}
          <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto p-1">
            {found.map((each) => (
              <li key={each.id}>
                <button
                  type="button"
                  aria-label={`${each.number} · ${formatAmount(dueOf(each))}`}
                  aria-pressed={each.id === chosen}
                  className={cn(
                    "grid w-full gap-0.5 rounded-xl border bg-muted/40 px-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-ring",
                    each.id === chosen && "border-primary bg-card ring-1 ring-primary dark:bg-secondary",
                  )}
                  onClick={() => choose(each.id)}
                >
                  <span className="truncate text-[15px] font-semibold">{nameOf(each)}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {[each.externalId, each.number, ...(orderWordsOf(on, each)?.hidesSearch ? [] : listedBy(each))]
                      .filter((text) => text !== null)
                      .join(" · ")}
                  </span>
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="text-xs text-muted-foreground">
                      {unitsOf(each) === 1 ? "1 item" : `${unitsOf(each)} items`}
                    </span>
                    <span className="text-[15px] font-semibold tabular-nums">{owedOn(each)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Button variant="ghost" onClick={onEndShift}>
            End shift
          </Button>
        </section>
        <section aria-label="Items" className="flex min-h-0 flex-col gap-2 p-3">
          <h2 className="sr-only">Items</h2>
          <Problem problem={queue.problem} actions={["item.add"]} />
          {order === undefined ? (
            <p className="text-muted-foreground">Choose an order, or open a new one, to add items.</p>
          ) : order.voided ? (
            <p className="text-muted-foreground">A void order takes no items.</p>
          ) : (
            <>
              {order.closed ? (
                <p className="rounded-lg bg-muted px-3 py-2 text-sm font-medium">
                  Paid. New items go on a linked order.
                </p>
              ) : null}
              <TerminalItems
                key={order.id}
                categories={copy.catalogue.categories}
                items={tillItems(copy, order, Date.now())}
                names={(skuId) => skuName(copy, skuId)}
                sold={(skuId) => unitsOf(order, skuId)}
                pending={queue.isPending}
                noteLabel={orderWordsOf(on, order)?.noteLabel ?? null}
                onAdd={(skuId, choiceIds, note) =>
                  queue.mutate({ type: "item.add", orderId: order.id, skuId, choiceIds, note })
                }
              />
            </>
          )}
        </section>
        <aside className="flex min-h-0 flex-col border-t bg-card lg:border-t-0 lg:border-l">
          {change === null ? null : (
            <p role="status" className="p-5 text-3xl font-semibold tabular-nums">
              Change {formatAmount(change)}
            </p>
          )}
          {order === undefined ? (
            <div className="space-y-2 p-5">
              <p className="text-muted-foreground">No order selected.</p>
              <Problem problem={queue.problem} actions={["cash.pay", "line.void", "order.void"]} />
            </div>
          ) : (
            <TerminalOrder
              key={order.id}
              copy={copy}
              order={order}
              queue={queue}
              onOpenScreen={(module) => show({ module, orderId: order.id })}
              onPaid={(given) => {
                setChosen(null);
                setChange(given);
              }}
              onVoided={() => choose(null)}
            />
          )}
        </aside>
      </div>
      {asking ? (
        <TerminalNewOrder customers={copy.customers} queue={queue} onOpen={openOrder} onClose={() => ask(false)} />
      ) : null}
    </TerminalScreen>
  );
}
