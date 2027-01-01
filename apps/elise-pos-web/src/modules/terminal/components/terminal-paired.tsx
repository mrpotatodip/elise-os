import type { PairedTerminal } from "@repo/contracts";

import { useTerminalActions } from "../hooks/use-terminal-actions.ts";
import { useTerminalSignedIn } from "../hooks/use-terminal-signed-in.ts";
import { useSuspenseTerminalTill, useTerminalSync } from "../hooks/use-terminal-till.ts";
import { TerminalActions } from "./terminal-actions.tsx";
import { TerminalHeader } from "./terminal-header.tsx";
import { TerminalSession } from "./terminal-session.tsx";
import { TerminalSignIn } from "./terminal-sign-in.tsx";
import { TerminalUnpaired } from "./terminal-unpaired.tsx";

export type TerminalPairedProps = { readonly pairing: PairedTerminal };

export function TerminalPaired({ pairing }: TerminalPairedProps) {
  const sync = useTerminalSync(pairing);
  const { markSeen } = useTerminalActions();
  const till = useSuspenseTerminalTill();
  const { signedIn, removed, signIn, enteredPin, signOut } = useTerminalSignedIn(
    pairing,
    till.copy,
    sync.dataUpdatedAt,
  );
  const queue = till.queue;
  const unsent = queue.filter((entry) => entry.status === "waiting").length;
  const revoked = till.revoked === true;
  const offline = sync.error !== null;

  if (signedIn !== null && !revoked) {
    const { staff, activeAt } = signedIn;
    return (
      <TerminalSession
        key={staff.id}
        pairing={pairing}
        staff={staff}
        activeAt={activeAt}
        onReturn={() => enteredPin(staff)}
        offline={offline}
        onSeen={markSeen.mutate}
        onSignOut={signOut}
      />
    );
  }

  return (
    <section className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-6 p-[max(1.5rem,env(safe-area-inset-bottom))]">
      <TerminalHeader pairing={pairing} offline={revoked ? null : offline} />
      <div className="flex flex-1 flex-col">
        {revoked ? (
          <TerminalUnpaired unsent={unsent} />
        ) : (
          <TerminalSignIn pairing={pairing} unsent={unsent} removed={removed} onSignedIn={signIn} />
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
