import type { PairedTerminal, TerminalStaffListItem } from "@repo/contracts";
import { useState } from "react";

import { Alert } from "#/components/ui/alert";

import { useTerminalActions } from "../hooks/use-terminal-actions.ts";
import { useSuspenseTerminalTill, useTerminalSync } from "../hooks/use-terminal-till.ts";
import { codeOf } from "../utils/terminal-problems.ts";
import { TerminalActions } from "./terminal-actions.tsx";
import { TerminalHeader } from "./terminal-header.tsx";
import { TerminalSignIn } from "./terminal-sign-in.tsx";
import { TerminalSignedIn } from "./terminal-signed-in.tsx";
import { TerminalUnpaired } from "./terminal-unpaired.tsx";

export type TerminalPairedProps = { readonly pairing: PairedTerminal };

export function TerminalPaired({ pairing }: TerminalPairedProps) {
  const [staff, setStaff] = useState<TerminalStaffListItem | null>(null);
  const sync = useTerminalSync(pairing);
  const { markSeen } = useTerminalActions();
  const till = useSuspenseTerminalTill();
  const queue = till.queue;
  const unsent = queue.filter((entry) => entry.status === "waiting").length;
  const revoked = till.revoked === true;
  const offline = sync.error !== null && codeOf(sync.error) === "OFFLINE";
  const problem =
    sync.error === null || offline || revoked ? null : (
      <Alert variant="destructive" className="rounded-none border-x-0 border-t-0 px-5">
        Not sent yet. Your sales are kept on this terminal. If this stays, tell a manager.
      </Alert>
    );

  if (staff !== null && !revoked) {
    return (
      <TerminalSignedIn
        pairing={pairing}
        staff={staff}
        offline={offline}
        problem={problem}
        onSeen={markSeen.mutate}
        onSignOut={() => setStaff(null)}
      />
    );
  }

  return (
    <section className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-6 p-[max(1.5rem,env(safe-area-inset-bottom))]">
      {problem}
      <TerminalHeader pairing={pairing} />
      <div className="flex flex-1 flex-col">
        {revoked ? (
          <TerminalUnpaired unsent={unsent} />
        ) : (
          <TerminalSignIn pairing={pairing} unsent={unsent} onSignedIn={setStaff} />
        )}
      </div>
      {queue.length === 0 ? null : (
        <details>
          <summary className="flex min-h-12 cursor-pointer items-center justify-center text-sm text-muted-foreground">
            {unsent === 0 ? "Activity on this terminal" : `Activity on this terminal, ${unsent} not sent`}
          </summary>
          <TerminalActions queue={queue} onSeen={null} />
        </details>
      )}
    </section>
  );
}
