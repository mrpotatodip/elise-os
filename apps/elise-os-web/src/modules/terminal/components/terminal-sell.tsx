import type { PairedTerminal, TerminalCopy } from "@repo/contracts";
import { useState } from "react";

import { Button } from "#/components/ui/button";

import { useTerminalActions, type TerminalQueue } from "../hooks/use-terminal-actions.ts";
import type { QueueEntry } from "../schemas/terminal-queue.ts";
import { tillView } from "../utils/terminal-view.ts";
import { TerminalAmountForm } from "./terminal-amount-form.tsx";
import { TerminalLastShift } from "./terminal-last-shift.tsx";
import { TerminalOrders } from "./terminal-orders.tsx";

export type TerminalSellProps = {
  readonly pairing: PairedTerminal;
  readonly staffId: string;
  readonly copy: TerminalCopy;
  readonly queued: readonly QueueEntry[];
};

export function TerminalSell({ pairing, staffId, copy, queued }: TerminalSellProps) {
  const { queue: record } = useTerminalActions();
  const queue: TerminalQueue = {
    isPending: record.isPending,
    mutate: (action, options) => record.mutate({ pairing, staffId, action }, options),
  };
  const [closing, setClosing] = useState(false);
  const view = tillView(copy, queued);

  return (
    <div className="space-y-4">
      {record.error === null ? null : (
        <p role="alert" className="font-medium text-destructive">
          {record.error.message}
        </p>
      )}
      {view.shiftId === null ? (
        <>
          <TerminalLastShift copy={copy} queued={queued} />
          <TerminalAmountForm
            label="Opening float"
            action="Open shift"
            pending={queue.isPending}
            onSubmit={(openingFloat) => {
              setClosing(false);
              queue.mutate({ type: "shift.open", openingFloat });
            }}
          />
        </>
      ) : closing ? (
        <div className="space-y-3">
          <TerminalAmountForm
            label="Counted cash"
            action="Close shift"
            withReason
            pending={queue.isPending}
            onSubmit={(countedCash, reason) => queue.mutate({ type: "shift.close", countedCash, reason })}
          />
          <Button variant="ghost" onClick={() => setClosing(false)}>
            Keep selling
          </Button>
        </div>
      ) : (
        <>
          <TerminalOrders copy={copy} orders={view.orders} queue={queue} />
          <Button variant="ghost" onClick={() => setClosing(true)}>
            End shift
          </Button>
        </>
      )}
    </div>
  );
}
