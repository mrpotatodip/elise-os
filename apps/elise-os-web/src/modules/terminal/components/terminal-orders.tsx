import type { TerminalCopy } from "@repo/contracts";
import { useState } from "react";

import { Button } from "#/components/ui/button";
import { Select } from "#/components/ui/select";

import type { TerminalQueue } from "../hooks/use-terminal-actions.ts";
import { newId } from "../utils/terminal-actions.ts";
import { formatAmount } from "../utils/terminal-money.ts";
import { dueOf, type TillOrder } from "../utils/terminal-view.ts";
import { TerminalOrder } from "./terminal-order.tsx";

export type TerminalOrdersProps = {
  readonly copy: TerminalCopy;
  readonly orders: readonly TillOrder[];
  readonly queue: TerminalQueue;
};

export function TerminalOrders({ copy, orders, queue }: TerminalOrdersProps) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [customerId, setCustomerId] = useState("");
  const [change, setChange] = useState<number | null>(null);
  const order = orders.find((each) => each.id === chosen);
  const choose = (orderId: string | null) => {
    setChange(null);
    setChosen(orderId);
  };
  const openOrder = () => {
    const orderId = newId();
    const action = { type: "order.open" as const, orderId, customerId: customerId === "" ? null : customerId };
    queue.mutate(action, { onSuccess: () => choose(orderId) });
  };

  return (
    <div className="space-y-4">
      {change === null ? null : (
        <p role="status" className="text-3xl font-bold">
          Change {formatAmount(change)}
        </p>
      )}
      {copy.customers.length === 0 ? null : (
        <label className="block space-y-2">
          <span className="block font-medium">Customer</span>
          <Select value={customerId} onChange={(event) => setCustomerId(event.target.value)}>
            <option value="">No customer</option>
            {copy.customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name}
              </option>
            ))}
          </Select>
        </label>
      )}
      <Button className="w-full" disabled={queue.isPending} onClick={openOrder}>
        New order
      </Button>
      <ul className="grid grid-cols-2 gap-3">
        {orders.map((each) => (
          <li key={each.id}>
            <Button
              variant={each.id === chosen ? "primary" : "secondary"}
              className="w-full"
              onClick={() => choose(each.id)}
            >
              {`${each.number} · ${formatAmount(dueOf(each))}`}
            </Button>
          </li>
        ))}
      </ul>
      {order === undefined ? null : (
        <TerminalOrder
          key={order.id}
          copy={copy}
          order={order}
          queue={queue}
          onPaid={(given) => {
            setChosen(null);
            setChange(given);
          }}
        />
      )}
    </div>
  );
}
