import { Badge } from "#/components/ui/badge";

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
  // -----
  // With nothing to list, only the connection is said: a pill, not a menu.
  // -----
  if (queue.length === 0 && !offline) {
    return (
      <Badge role="status" variant="success" className="mr-1">
        <span aria-hidden className="size-2 rounded-full bg-current" />
        Online
      </Badge>
    );
  }
  const summary = summaryOf(queue, offline);
  const synced = summary === "Synced";
  // -----
  // The summary takes focus when tapped: Safari does not give it, and with no
  // focus a tap outside the popover never blurs it.
  // -----
  return (
    <details
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") event.currentTarget.open = false;
      }}
    >
      <summary
        className="flex h-12 min-w-12 cursor-pointer list-none items-center justify-center rounded-lg px-1 active:bg-accent"
        onClick={(event) => event.currentTarget.focus()}
      >
        <Badge variant={synced ? "success" : "warning"}>
          <span aria-hidden className="size-2 rounded-full bg-current" />
          {summary}
        </Badge>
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
