import type { TerminalCopy } from "@repo/contracts";
import { ArrowLeft, Plus } from "lucide-react";
import { type ReactNode, useState } from "react";

import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Select } from "#/components/ui/select";
import { cn } from "#/lib/cn";
import type { ModuleQueue } from "#/lib/terminal-module";

import type { TerminalQueue } from "../hooks/use-terminal-actions.ts";
import { useTerminalDevice } from "../hooks/use-terminal-device.ts";
import { newId } from "../utils/terminal-actions.ts";
import { skuName, tillItems } from "../utils/terminal-catalogue.ts";
import { modulesOn } from "../utils/terminal-module-set.ts";
import { formatAmount } from "../utils/terminal-money.ts";
import { dueOf, type TillOrder } from "../utils/terminal-view.ts";
import { TerminalItems } from "./terminal-items.tsx";
import { TerminalNewCustomer } from "./terminal-new-customer.tsx";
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

export function TerminalOrders(props: TerminalOrdersProps) {
  const { copy, orders, queue, moduleQueue, account, problem, onEndShift } = props;
  const { modules } = useTerminalDevice();
  const on = modulesOn(modules, copy);
  const [chosen, setChosen] = useState<string | null>(null);
  const [customerId, setCustomerId] = useState("");
  const [search, setSearch] = useState("");
  const [externalId, setExternalId] = useState("");
  const [change, setChange] = useState<number | null>(null);
  // -----
  // The module whose way to start an order is open.
  // -----
  const [starting, setStarting] = useState<string | null>(null);
  const start = on.find(([name]) => name === starting)?.[1].start;
  // -----
  // The module whose full screen is open. It is looked up among the modules that
  // are on, so the screen of one switched off closes.
  // -----
  const [shown, setShown] = useState<string | null>(null);
  const full = on.find(([name]) => name === shown)?.[1].screen;
  const listedBy = (each: TillOrder) => on.flatMap(([, module]) => module.search?.(each) ?? []);
  const order = orders.find((each) => each.id === chosen);
  const picked = copy.customers.find((each) => each.id === customerId);
  const nameOf = (each: TillOrder) =>
    copy.customers.find((customer) => customer.id === each.customerId)?.name ?? "Walk-in";
  const wanted = search.trim().toLowerCase();
  const found = orders.filter((each) =>
    `${each.number} ${nameOf(each)} ${each.externalId ?? ""} ${listedBy(each).join(" ")}`
      .toLowerCase()
      .includes(wanted),
  );
  const choose = (orderId: string | null) => {
    setChange(null);
    setChosen(orderId);
    setStarting(null);
  };
  const openOrder = () => {
    const orderId = newId();
    const action = { type: "order.open" as const, orderId, customerId: picked?.id ?? null, externalId };
    setSearch("");
    queue.mutate(action, {
      onSuccess: () => {
        setExternalId("");
        choose(orderId);
      },
    });
  };

  if (full !== undefined) {
    return (
      <TerminalScreen
        account={account}
        problem={problem}
        toolbar={
          <>
            <Button variant="secondary" onClick={() => setShown(null)}>
              <ArrowLeft aria-hidden className="size-4" />
              Back to orders
            </Button>
            <h2 className="text-xl font-semibold">{full.label}</h2>
          </>
        }
      >
        <div className="min-h-0 flex-1 overflow-y-auto p-4 lg:p-6">
          <full.Screen key={shown} copy={copy} orders={orders} queue={moduleQueue} />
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
          <Input
            type="search"
            className="w-56"
            aria-label="Find order"
            placeholder="Find order"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <Button variant="secondary" disabled={queue.isPending} onClick={openOrder}>
            <Plus aria-hidden className="size-4" />
            New order
          </Button>
          {on.map(([name, module]) =>
            module.start === undefined ? null : (
              <Button
                key={name}
                variant="secondary"
                onClick={() => {
                  choose(null);
                  setStarting(name);
                }}
              >
                <Plus aria-hidden className="size-4" />
                {module.start.label}
              </Button>
            ),
          )}
          {on.map(([name, module]) =>
            module.screen === undefined ? null : (
              <Button key={name} variant="secondary" onClick={() => setShown(name)}>
                {module.screen.label}
              </Button>
            ),
          )}
        </>
      }
    >
      <div className="grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_22rem] lg:overflow-hidden">
        <section aria-label="Open orders" className="flex min-h-0 flex-col gap-3 p-4 lg:p-6">
          <h2 className="text-xl font-semibold">Open orders</h2>
          {copy.customers.length === 0 ? null : (
            <label className="block space-y-1">
              <span className="block text-sm font-medium">Customer</span>
              <Select value={picked?.id ?? ""} onChange={(event) => setCustomerId(event.target.value)}>
                <option value="">No customer</option>
                {copy.customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.name}
                  </option>
                ))}
              </Select>
            </label>
          )}
          {start === undefined ? <TerminalNewCustomer queue={queue} onAdded={setCustomerId} /> : null}
          <label className="block space-y-1">
            <span className="block text-sm font-medium">External ID</span>
            <Input
              className="min-h-12"
              maxLength={64}
              autoComplete="off"
              value={externalId}
              onChange={(event) => setExternalId(event.target.value)}
            />
          </label>
          <ul className="-mx-6 grid min-h-0 flex-1 grid-cols-2 content-start gap-3 overflow-y-auto px-6 pt-1 pb-8">
            {found.map((each) => (
              <li key={each.id}>
                <button
                  type="button"
                  aria-label={`${each.number} · ${formatAmount(dueOf(each))}`}
                  aria-pressed={each.id === chosen}
                  className={cn(
                    "grid w-full gap-0.5 rounded-xl border bg-muted/40 p-3 text-left focus-visible:outline-2 focus-visible:outline-ring",
                    each.id === chosen &&
                      "border-transparent bg-card shadow-[0_0_0_1px_oklch(0_0_0/0.12),0_10px_24px_-4px_oklch(0_0_0/0.45)] dark:bg-secondary",
                  )}
                  onClick={() => choose(each.id)}
                >
                  <span className="truncate text-[15px] font-semibold">{nameOf(each)}</span>
                  <span className="truncate text-xs text-muted-foreground">{each.number}</span>
                  {listedBy(each).map((listed) => (
                    <span key={listed} className="truncate text-xs font-semibold">
                      {listed}
                    </span>
                  ))}
                  {each.externalId === null ? null : (
                    <span className="truncate text-xs font-semibold">{each.externalId}</span>
                  )}
                  <span className="text-[15px] font-semibold tabular-nums">{formatAmount(dueOf(each))}</span>
                  <span className="text-xs text-muted-foreground">
                    {unitsOf(each) === 1 ? "1 item" : `${unitsOf(each)} items`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Button variant="ghost" onClick={onEndShift}>
            End shift
          </Button>
        </section>
        <section aria-label={start?.label ?? "Items"} className="flex min-h-0 flex-col gap-3 p-4 lg:p-6">
          <h2 className="text-xl font-semibold">{start?.label ?? "Items"}</h2>
          {start !== undefined ? (
            <start.Panel
              key={starting}
              copy={copy}
              queue={moduleQueue}
              newId={newId}
              newCustomer={(onAdded) => <TerminalNewCustomer queue={queue} onAdded={onAdded} />}
              onStart={() => setSearch("")}
              onStarted={choose}
              onClose={() => setStarting(null)}
            />
          ) : order === undefined ? (
            <p className="text-muted-foreground">Choose an order, or open a new one, to add items.</p>
          ) : (
            <TerminalItems
              key={order.id}
              categories={copy.catalogue.categories}
              items={tillItems(copy, order, Date.now())}
              names={(skuId) => skuName(copy, skuId)}
              sold={(skuId) => unitsOf(order, skuId)}
              pending={queue.isPending}
              noteLabel={
                on.map(([, module]) => module.orderWords?.(order)?.noteLabel ?? null).find((label) => label !== null) ??
                null
              }
              onAdd={(skuId, choiceIds, note) =>
                queue.mutate({ type: "item.add", orderId: order.id, skuId, choiceIds, note })
              }
            />
          )}
        </section>
        <aside className="flex min-h-0 flex-col border-t bg-card lg:border-t-0 lg:border-l">
          {change === null ? null : (
            <p role="status" className="p-5 text-3xl font-semibold tabular-nums">
              Change {formatAmount(change)}
            </p>
          )}
          {order === undefined ? (
            <p className="p-5 text-muted-foreground">No order selected.</p>
          ) : (
            <TerminalOrder
              key={order.id}
              copy={copy}
              order={order}
              queue={queue}
              moduleQueue={moduleQueue}
              onPaid={(given) => {
                setChosen(null);
                setChange(given);
              }}
              onVoided={() => choose(null)}
            />
          )}
        </aside>
      </div>
    </TerminalScreen>
  );
}
