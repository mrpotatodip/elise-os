import { CloudAlert, CloudCheck, CloudOff } from "lucide-react";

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
  const synced = summary === "Synced";
  const Icon = synced ? CloudCheck : offline ? CloudOff : CloudAlert;
  return (
    <details
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
      }}
    >
      <summary
        className={cn(
          "flex h-12 min-w-12 cursor-pointer items-center justify-center gap-2 rounded-lg px-2 text-sm font-medium text-warning active:bg-accent",
          synced && "text-muted-foreground",
        )}
      >
        <Icon aria-hidden className="size-4 shrink-0" />
        <span className={cn(synced && "max-md:sr-only")}>{summary}</span>
      </summary>
      <div
        tabIndex={-1}
        className="outline-none absolute right-0 z-40 max-h-96 w-96 max-w-[90vw] overflow-y-auto rounded-xl border bg-popover p-4 shadow-raised"
      >
        {queue.some((entry) => entry.status === "waiting") ? (
          <p className="pb-3 text-sm">
            What is not synced is saved on this terminal. It is sent by itself once the server can be reached.
          </p>
        ) : null}
        <TerminalActions queue={queue} onSeen={onSeen} />
      </div>
    </details>
  );
}
