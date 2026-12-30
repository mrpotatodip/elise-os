import type { TerminalCopy } from "@repo/contracts";

import type { QueueEntry } from "../schemas/terminal-queue.ts";
import { formatAmount } from "../utils/terminal-money.ts";

export type TerminalLastShiftProps = { readonly copy: TerminalCopy; readonly queued: readonly QueueEntry[] };

// -----
// Only the server knows the expected cash, so a close it has not answered has no
// variance yet. The copy then still holds the shift before it.
// -----
const closeOnItsWay = (queued: readonly QueueEntry[]) =>
  queued.some((entry) => entry.command.type === "shift.close" && !entry.inCopy && entry.status !== "refused");

export function TerminalLastShift({ copy, queued }: TerminalLastShiftProps) {
  if (closeOnItsWay(queued)) return <p role="status">The variance shows once the close is sent.</p>;
  const shift = copy.lastClosedShift;
  if (shift === null) return null;
  const { countedCash, expectedCash, variance, reason } = shift;
  return (
    <div role="status" className="space-y-1">
      <p className="text-xl font-bold">
        {`Last shift: counted ${formatAmount(countedCash)}, expected ${formatAmount(expectedCash)}, variance ${formatAmount(variance)}`}
      </p>
      <p>Reason: {reason}</p>
    </div>
  );
}
