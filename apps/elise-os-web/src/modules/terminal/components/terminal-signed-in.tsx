import type { PairedTerminal, StaffSession } from "@repo/contracts";

import { Button } from "#/components/ui/button";

import { useTerminalTill } from "../hooks/use-terminal-till.ts";
import { TerminalSell } from "./terminal-sell.tsx";

export type TerminalSignedInProps = {
  readonly pairing: PairedTerminal;
  readonly session: StaffSession;
  readonly onSignOut: () => void;
};

export function TerminalSignedIn({ pairing, session, onSignOut }: TerminalSignedInProps) {
  const till = useTerminalTill().data;
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">{session.staff.name} is signed in</h1>
        <Button variant="secondary" onClick={onSignOut}>
          Sign out
        </Button>
      </div>
      {till === undefined ? <p role="status">Loading…</p> : null}
      {till?.copy === null ? (
        <p role="status">This terminal has no terminal copy yet. Connect to the network to download it.</p>
      ) : null}
      {till?.copy ? (
        <TerminalSell
          key={session.staff.id}
          pairing={pairing}
          staffId={session.staff.id}
          copy={till.copy}
          queued={till.queue}
        />
      ) : null}
    </div>
  );
}
