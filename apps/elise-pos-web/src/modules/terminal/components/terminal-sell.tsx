import type { PairedTerminal, TerminalCopy } from "@repo/contracts";
import { type ReactNode, useState } from "react";

import { Problem } from "#/components/ui/problem";
import type { ModuleQueue } from "#/modules/shared";

import { useTerminalActions, type TerminalQueue } from "../hooks/use-terminal-actions.ts";
import { useTerminalDevice } from "../hooks/use-terminal-device.ts";
import type { QueueEntry } from "../schemas/terminal-queue.ts";
import { addQuestion, tillView } from "../utils/terminal-view.ts";
import { TerminalAmountForm } from "./terminal-amount-form.tsx";
import { TerminalLastShift } from "./terminal-last-shift.tsx";
import { TerminalOpenShift, type TerminalOpenShiftProps } from "./terminal-open-shift.tsx";
import { TerminalOrders } from "./terminal-orders.tsx";
import { TerminalScreen } from "./terminal-screen.tsx";
import { TerminalShiftClose } from "./terminal-shift-close.tsx";

export type TerminalSellProps = {
  readonly pairing: PairedTerminal;
  readonly staffId: string;
  readonly copy: TerminalCopy;
  readonly queued: readonly QueueEntry[];
  readonly account: ReactNode;
  // -----
  // What the open shift screen shows in place of the top bar.
  // -----
  readonly frame: Pick<TerminalOpenShiftProps, "staffName" | "offline" | "onSeen" | "onSignOut">;
};

export function TerminalSell({ pairing, staffId, copy, queued, account, frame }: TerminalSellProps) {
  const { queue: record } = useTerminalActions();
  const problem =
    record.error === null || record.variables === undefined
      ? null
      : { action: record.variables.action.type, message: record.error.message };
  const queue: TerminalQueue = {
    isPending: record.isPending,
    problem,
    clearProblem: record.reset,
    mutate: (action, options) => record.mutate({ pairing, staffId, action }, options),
  };
  const moduleQueue: ModuleQueue = {
    isPending: record.isPending,
    problem,
    clearProblem: record.reset,
    mutate: (action, onSuccess) =>
      record.mutate({ pairing, staffId, action }, onSuccess === undefined ? {} : { onSuccess }),
  };
  const [closing, setClosing] = useState(false);
  const { modules } = useTerminalDevice();
  const view = tillView(copy, queued, modules);

  if (view.shiftId !== null && !closing) {
    return (
      <TerminalOrders
        copy={{ ...copy, customers: view.customers }}
        orders={view.orders}
        parts={view.parts}
        queue={queue}
        moduleQueue={moduleQueue}
        questionBefore={(orderId, skuId) => addQuestion({ copy, queue: queued, modules }, orderId, skuId)}
        account={account}
        onEndShift={() => {
          queue.clearProblem();
          setClosing(true);
        }}
      />
    );
  }

  const openShift = copy.openShift?.id === view.shiftId ? copy.openShift : null;
  // -----
  // Still closing with no shift left: this staff member has just closed one.
  // -----
  const lastShift = <TerminalLastShift copy={copy} queued={queued} justClosed={closing} />;
  if (view.shiftId === null) {
    return (
      <TerminalOpenShift {...frame} pairing={pairing} queued={queued}>
        {closing ? lastShift : null}
        <div className="space-y-2">
          <h2 className="text-3xl font-medium tracking-tight">{closing ? "Open next shift" : "Open shift"}</h2>
          <p className="text-muted-foreground">Count the cash in the drawer, then enter it.</p>
        </div>
        <div className="mx-auto w-full max-w-72 text-left">
          <TerminalAmountForm
            label="Opening float"
            action="Open shift"
            spaced
            pending={queue.isPending}
            problem={<Problem problem={problem} actions={["shift.open"]} />}
            onEdit={queue.clearProblem}
            onSubmit={(openingFloat) => {
              setClosing(false);
              queue.mutate({ type: "shift.open", openingFloat });
            }}
          />
        </div>
        {closing ? null : lastShift}
      </TerminalOpenShift>
    );
  }

  return (
    <TerminalScreen
      account={account}
      toolbar={
        <p className="px-3 text-[15px] font-medium">
          {pairing.store.name} · {pairing.terminal.code}
        </p>
      }
    >
      <div className="mx-auto min-h-0 w-full max-w-md space-y-4 overflow-y-auto p-6 lg:pt-16">
        <TerminalShiftClose
          shift={openShift}
          openedBy={copy.staff.find((each) => each.id === openShift?.openedBy)?.name ?? null}
          openOrders={view.orders.filter((order) => !order.closed).length}
          pending={queue.isPending}
          problem={<Problem problem={problem} actions={["shift.close"]} />}
          onClose={(countedCash, reason) => queue.mutate({ type: "shift.close", countedCash, reason })}
          onKeepSelling={() => {
            queue.clearProblem();
            setClosing(false);
          }}
        />
      </div>
    </TerminalScreen>
  );
}
