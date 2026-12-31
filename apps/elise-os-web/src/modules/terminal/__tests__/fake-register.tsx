import { Button } from "#/components/ui/button";
import type { TerminalModule, TillOrder } from "#/lib/terminal-module";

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
    start: {
      label: "New stamp card",
      Panel: ({ queue, newId, onStarted }) => {
        const orderId = newId();
        return (
          <Button onClick={() => queue.mutate({ type: `${name}.open`, orderId }, () => onStarted(orderId))}>
            Open stamp card
          </Button>
        );
      },
    },
    details: ({ order, queue }) => (
      <>
        <p>Stamps: {stamps(order)}</p>
        <Button disabled={queue.isPending} onClick={() => queue.mutate({ type: `${name}.stamp`, orderId: order.id })}>
          Stamp
        </Button>
      </>
    ),
    orderWords: (order) => (stamps(order) > 0 ? WORDS : null),
    search: (order) => (stamps(order) > 0 ? `CARD-${stamps(order)}` : null),
    screen: {
      label: "Stamp board",
      Screen: ({ orders }) => <p>{orders.filter((order) => stamps(order) > 0).length} stamped</p>,
    },
  };
};
