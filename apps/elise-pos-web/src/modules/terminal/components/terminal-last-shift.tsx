import type { TerminalCopy } from "@repo/contracts";

import { Card } from "#/components/ui/card";

import type { QueueEntry } from "../schemas/terminal-queue.ts";
import { formatAmount } from "../utils/terminal-money.ts";

export type TerminalLastShiftProps = {
  readonly copy: TerminalCopy;
  readonly queued: readonly QueueEntry[];
  // -----
  // The staff member has just closed it, so its result is the news.
  // -----
  readonly justClosed: boolean;
};

// -----
// Only the server knows the expected cash, so a close it has not answered has no
// variance yet. The copy then still holds the shift before it.
// -----
const closeOnItsWay = (queued: readonly QueueEntry[]) =>
  queued.some((entry) => entry.command.type === "shift.close" && !entry.inCopy && entry.status !== "refused");

const differenceOf = (variance: number) => {
  if (variance === 0) return "The count matches";
  return variance < 0 ? "Short" : "Over";
};

export function TerminalLastShift({ copy, queued, justClosed }: TerminalLastShiftProps) {
  const waiting = closeOnItsWay(queued);
  const shift = waiting ? null : copy.lastClosedShift;
  if (!justClosed && !waiting && shift === null) return null;
  return (
    <Card role="status" className="space-y-1 text-sm">
      {justClosed ? <h2 className="text-2xl font-semibold">Shift closed</h2> : null}
      {waiting ? <p>The variance shows once the close is sent.</p> : null}
      {shift === null || !justClosed ? null : (
        <p className="text-3xl font-semibold tabular-nums">
          {differenceOf(shift.variance)}
          {shift.variance === 0 ? "" : ` ${formatAmount(Math.abs(shift.variance))}`}
        </p>
      )}
      {shift === null ? null : (
        <>
          <p className="font-medium">
            {`${justClosed ? "Counted" : "Last shift: counted"} ${formatAmount(shift.countedCash)}, expected ${formatAmount(shift.expectedCash)}, variance ${formatAmount(shift.variance)}`}
          </p>
          <p className="text-muted-foreground">Expected is the opening float plus cash taken, less cash paid out.</p>
          <p className="text-muted-foreground">Reason: {shift.reason}</p>
        </>
      )}
    </Card>
  );
}
