import { Button } from "#/components/ui/button";
import { cn } from "#/lib/cn";

import { useTerminalDevice } from "../hooks/use-terminal-device.ts";
import type { QueueEntry } from "../schemas/terminal-queue.ts";
import { actionWords } from "../utils/terminal-action-words.ts";

export type TerminalActionsProps = {
  readonly queue: readonly QueueEntry[];
  readonly onSeen: ((commandId: string) => void) | null;
};

export function TerminalActions({ queue, onSeen }: TerminalActionsProps) {
  const { modules } = useTerminalDevice();
  return (
    <section aria-label="Actions">
      <ul className="space-y-1">
        {queue.toReversed().map((entry) => (
          <li
            key={entry.command.commandId}
            className={cn("text-muted-foreground", entry.status === "refused" && "font-medium text-destructive")}
          >
            <span>{actionWords(entry, modules)}</span>
            {onSeen === null || entry.status !== "refused" || entry.seen ? null : (
              <Button variant="ghost" onClick={() => onSeen(entry.command.commandId)}>
                Seen
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
