import type { QueueEntry } from "../schemas/terminal-queue.ts";
import { actionWords } from "../utils/terminal-action-words.ts";
import { cn } from "#/lib/cn";

export type TerminalActionsProps = { readonly queue: readonly QueueEntry[] };

export function TerminalActions({ queue }: TerminalActionsProps) {
  const unsent = queue.filter((entry) => entry.status === "waiting").length;
  return (
    <section aria-label="Actions" className="space-y-2 border-t border-border pt-4">
      <h2 className="text-xl font-bold">{unsent === 0 ? "Actions" : `Actions, ${unsent} not sent`}</h2>
      <ul className="space-y-1">
        {queue.toReversed().map((entry) => (
          <li
            key={entry.command.commandId}
            className={cn("text-muted-foreground", entry.status === "refused" && "font-medium text-destructive")}
          >
            {actionWords(entry)}
          </li>
        ))}
      </ul>
    </section>
  );
}
