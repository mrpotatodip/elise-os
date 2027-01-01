import type { PairedTerminal } from "@repo/contracts";
import type { ReactNode } from "react";

import { Button } from "#/components/ui/button";

import type { QueueEntry } from "../schemas/terminal-queue.ts";
import { TerminalActions } from "./terminal-actions.tsx";
import { TerminalColumn } from "./terminal-column.tsx";
import { TerminalHeader } from "./terminal-header.tsx";

export type TerminalOpenShiftProps = {
  readonly pairing: PairedTerminal;
  readonly staffName: string;
  readonly offline: boolean;
  readonly queued: readonly QueueEntry[];
  readonly onSeen: (commandId: string) => void;
  readonly onSignOut: () => void;
  readonly children: ReactNode;
};

// -----
// No shift is open, so nothing is being sold yet: the screen is framed like the
// sign-in screens, with no top bar.
// -----
export function TerminalOpenShift(props: TerminalOpenShiftProps) {
  const { pairing, staffName, offline, queued, onSeen, onSignOut, children } = props;
  return (
    <section className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-6 p-[max(1.5rem,env(safe-area-inset-bottom))]">
      <h1 className="sr-only">{staffName} is signed in</h1>
      <TerminalHeader pairing={pairing} offline={offline} />
      <TerminalColumn className="flex flex-1 flex-col gap-10">
        <div className="my-auto space-y-6">{children}</div>
        <Button variant="ghost" size="compact" onClick={onSignOut}>
          Sign out
        </Button>
      </TerminalColumn>
      {queued.length === 0 ? null : (
        <details>
          <summary className="flex min-h-12 cursor-pointer items-center justify-center text-sm text-muted-foreground">
            Activity on this terminal
          </summary>
          <TerminalActions queue={queued} onSeen={onSeen} />
        </details>
      )}
    </section>
  );
}
