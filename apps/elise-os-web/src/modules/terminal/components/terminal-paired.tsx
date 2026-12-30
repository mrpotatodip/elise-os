import type { PairedTerminal, TerminalStaffListItem } from "@repo/contracts";
import { useState } from "react";

import { useTerminalActions } from "../hooks/use-terminal-actions.ts";
import { useTerminalSync, useTerminalTill } from "../hooks/use-terminal-till.ts";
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
  const queue = useTerminalTill().data?.queue ?? [];
  const unsent = queue.filter((entry) => entry.status === "waiting").length;
  const revoked = sync.error !== null && codeOf(sync.error) === "UNAUTHORIZED";
  const problem = sync.error !== null && codeOf(sync.error) !== "OFFLINE" ? sync.error.message : null;

  return (
    <section className="w-full max-w-2xl space-y-6">
      <TerminalHeader pairing={pairing} />
      {problem === null || revoked ? null : (
        <p role="alert" className="text-destructive">
          The queue could not be sent: {problem}
        </p>
      )}
      {revoked ? (
        <TerminalUnpaired unsent={unsent} />
      ) : staff === null ? (
        <TerminalSignIn pairing={pairing} unsent={unsent} onSignedIn={setStaff} />
      ) : (
        <TerminalSignedIn pairing={pairing} staff={staff} onSignOut={() => setStaff(null)} />
      )}
      {queue.length === 0 ? null : (
        <TerminalActions queue={queue} onSeen={staff === null || revoked ? null : markSeen.mutate} />
      )}
    </section>
  );
}
