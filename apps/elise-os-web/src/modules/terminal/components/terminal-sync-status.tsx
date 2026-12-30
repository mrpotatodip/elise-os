import { cn } from "#/lib/cn";

import type { QueueEntry } from "../schemas/terminal-queue.ts";
import { TerminalActions } from "./terminal-actions.tsx";

export type TerminalSyncStatusProps = {
  readonly queue: readonly QueueEntry[];
  readonly offline: boolean;
  readonly onSeen: (commandId: string) => void;
};

const summaryOf = (queue: readonly QueueEntry[], offline: boolean) => {
  const unsent = queue.filter((entry) => entry.status === "waiting").length;
  const refused = queue.filter((entry) => entry.status === "refused" && !entry.seen).length;
  const words = [
    offline ? "Offline" : "",
    unsent === 0 ? "" : `${unsent} not synced`,
    refused === 0 ? "" : `${refused} refused`,
  ].filter(Boolean);
  return words.length === 0 ? "Synced" : words.join(", ");
};

export function TerminalSyncStatus({ queue, offline, onSeen }: TerminalSyncStatusProps) {
  if (queue.length === 0 && !offline) return null;
  const summary = summaryOf(queue, offline);
  return (
    <details className="relative">
      <summary
        className={cn(
          "flex h-11 cursor-pointer items-center gap-2 text-sm font-medium text-warning",
          summary === "Synced" && "text-muted-foreground",
        )}
      >
        <span aria-hidden className="size-2 rounded-full bg-current" />
        {summary}
      </summary>
      <div className="absolute right-0 z-40 max-h-96 w-96 max-w-[90vw] overflow-y-auto rounded-xl border bg-popover p-4 shadow-raised">
        <TerminalActions queue={queue} onSeen={onSeen} />
      </div>
    </details>
  );
}
