import type { TerminalCopy } from "@repo/contracts";
import { Plus } from "lucide-react";
import { type ReactNode, useState } from "react";

import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Select } from "#/components/ui/select";
import { cn } from "#/lib/cn";
import { GolfPassportForm, type PassportDetails, passportOf } from "#/modules/golf";

import type { TerminalQueue } from "../hooks/use-terminal-actions.ts";
import { newId } from "../utils/terminal-actions.ts";
import { skuName, tillItems } from "../utils/terminal-catalogue.ts";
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
  readonly account: ReactNode;
  readonly problem: ReactNode;
  readonly onEndShift: () => void;
};

const unitsOf = (order: TillOrder, skuId?: string) =>
  order.lines
    .filter((line) => line.status === "active" && (skuId === undefined || line.skuId === skuId))
    .reduce((sum, line) => sum + line.quantity, 0);

export function TerminalOrders({ copy, orders, queue, account, problem, onEndShift }: TerminalOrdersProps) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [customerId, setCustomerId] = useState("");
  const [search, setSearch] = useState("");
  const [externalId, setExternalId] = useState("");
  const [change, setChange] = useState<number | null>(null);
  const [openingPassport, setOpeningPassport] = useState(false);
  const order = orders.find((each) => each.id === chosen);
  const picked = copy.customers.find((each) => each.id === customerId);
  const nameOf = (each: TillOrder) =>
    copy.customers.find((customer) => customer.id === each.customerId)?.name ?? "Walk-in";
  const wanted = search.trim().toLowerCase();
  const found = orders.filter((each) =>
    `${each.number} ${nameOf(each)} ${each.externalId ?? ""} ${passportOf(each)?.number ?? ""}`
      .toLowerCase()
      .includes(wanted),
  );
  const choose = (orderId: string | null) => {
    setChange(null);
    setChosen(orderId);
    setOpeningPassport(false);
  };
  const openPassport = (details: PassportDetails, bagTag: string) => {
    const orderId = newId();
    setSearch("");
    queue.mutate(
      { type: "passport.open", orderId, ...details },
      {
        onSuccess: () => {
          choose(orderId);
          if (bagTag !== "") queue.mutate({ type: "passport.tag", orderId, bagTag });
        },
      },
    );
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
          {copy.golf === null ? null : (
            <Button
              variant="secondary"
              onClick={() => {
                choose(null);
                setOpeningPassport(true);
              }}
            >
              <Plus aria-hidden className="size-4" />
              New passport
            </Button>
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
          {openingPassport ? null : <TerminalNewCustomer queue={queue} onAdded={setCustomerId} />}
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
                  {passportOf(each) === null ? null : (
                    <span className="truncate text-xs font-semibold">{passportOf(each)?.number}</span>
                  )}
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
        <section
          aria-label={openingPassport ? "New passport" : "Items"}
          className="flex min-h-0 flex-col gap-3 p-4 lg:p-6"
        >
          <h2 className="text-xl font-semibold">{openingPassport ? "New passport" : "Items"}</h2>
          {openingPassport ? (
            <GolfPassportForm
              customers={copy.customers}
              caddies={copy.golf?.caddies ?? []}
              pending={queue.isPending}
              newPlayer={(onAdded) => <TerminalNewCustomer queue={queue} onAdded={onAdded} />}
              onOpen={openPassport}
              onClose={() => setOpeningPassport(false)}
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
              noteLabel={passportOf(order) === null ? null : "Slip number"}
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
