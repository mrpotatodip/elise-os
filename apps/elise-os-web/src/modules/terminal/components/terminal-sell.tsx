import type { PairedTerminal, TerminalCopy } from "@repo/contracts";
import { type ReactNode, useState } from "react";

import { Button } from "#/components/ui/button";
import type { ModuleQueue } from "#/lib/terminal-module";

import { useTerminalActions, type TerminalQueue } from "../hooks/use-terminal-actions.ts";
import { useTerminalDevice } from "../hooks/use-terminal-device.ts";
import type { QueueEntry } from "../schemas/terminal-queue.ts";
import { tillView } from "../utils/terminal-view.ts";
import { TerminalAmountForm } from "./terminal-amount-form.tsx";
import { TerminalLastShift } from "./terminal-last-shift.tsx";
import { TerminalOrders } from "./terminal-orders.tsx";
import { TerminalScreen } from "./terminal-screen.tsx";

export type TerminalSellProps = {
  readonly pairing: PairedTerminal;
  readonly staffId: string;
  readonly copy: TerminalCopy;
  readonly queued: readonly QueueEntry[];
  readonly account: ReactNode;
  readonly problem: ReactNode;
};

export function TerminalSell({ pairing, staffId, copy, queued, account, problem }: TerminalSellProps) {
  const { queue: record } = useTerminalActions();
  const queue: TerminalQueue = {
    isPending: record.isPending,
    mutate: (action, options) => record.mutate({ pairing, staffId, action }, options),
  };
  const moduleQueue: ModuleQueue = {
    isPending: record.isPending,
    mutate: (action, onSuccess) =>
      record.mutate({ pairing, staffId, action }, onSuccess === undefined ? {} : { onSuccess }),
  };
  const [closing, setClosing] = useState(false);
  const { modules } = useTerminalDevice();
  const view = tillView(copy, queued, modules);
  const refusal =
    record.error === null ? null : (
      <p role="alert" className="px-5 py-2 font-medium text-destructive">
        {record.error.message}
      </p>
    );
  const problems = (
    <>
      {problem}
      {refusal}
    </>
  );

  if (view.shiftId !== null && !closing) {
    return (
      <TerminalOrders
        copy={{ ...copy, customers: view.customers }}
        orders={view.orders}
        queue={queue}
        moduleQueue={moduleQueue}
        account={account}
        problem={problems}
        onEndShift={() => setClosing(true)}
      />
    );
  }

  return (
    <TerminalScreen account={account} problem={problems}>
      <div className="mx-auto w-full max-w-md space-y-3 p-6">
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
        ) : (
          <>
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
          </>
        )}
      </div>
    </TerminalScreen>
  );
}
