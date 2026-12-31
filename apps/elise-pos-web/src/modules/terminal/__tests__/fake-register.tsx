import { Button } from "#/components/ui/button";
import type { TerminalModule, TillOrder } from "#/modules/shared";

import { fakeModule, stampsOf } from "./fake-module.ts";

const WORDS = {
  showsExternalId: false,
  noteLabel: "Card number",
  notePrefix: "Card",
  paid: "This card is paid.",
  voided: "This card is void.",
};

// -----
// The fake module's parts of the register's screens.
// -----
export const fakeRegister = (name: string): TerminalModule => {
  const stamps = (order: TillOrder) => stampsOf(order, name);
  return {
    ...fakeModule(name, "Stamp the order first"),
    summary: (order) => `Stamps: ${stamps(order)}`,
    orderWords: (order) => (stamps(order) > 0 ? WORDS : null),
    search: (order) => (stamps(order) > 0 ? `CARD-${stamps(order)}` : null),
    screen: {
      label: "Stamp board",
      Screen: ({ orders, queue, newId, orderId, onOpenOrder }) => {
        const nextId = newId();
        return (
          <>
            <p>{orders.filter((order) => stamps(order) > 0).length} stamped</p>
            {orderId === null ? (
              <Button
                onClick={() => queue.mutate({ type: `${name}.open`, orderId: nextId }, () => onOpenOrder(nextId))}
              >
                Open stamp card
              </Button>
            ) : (
              <>
                <Button disabled={queue.isPending} onClick={() => queue.mutate({ type: `${name}.stamp`, orderId })}>
                  Stamp
                </Button>
                <Button onClick={() => onOpenOrder(orderId)}>Open order</Button>
              </>
            )}
          </>
        );
      },
    },
  };
};
