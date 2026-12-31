import type { PairedTerminal, TerminalStaffListItem } from "@repo/contracts";
import type { ReactNode } from "react";

import { Empty } from "#/components/ui/empty";

import { useSuspenseTerminalTill } from "../hooks/use-terminal-till.ts";
import { TerminalAccountMenu } from "./terminal-account-menu.tsx";
import { TerminalScreen } from "./terminal-screen.tsx";
import { TerminalSell } from "./terminal-sell.tsx";
import { TerminalSyncStatus } from "./terminal-sync-status.tsx";

export type TerminalSignedInProps = {
  readonly pairing: PairedTerminal;
  readonly staff: TerminalStaffListItem;
  readonly offline: boolean;
  readonly problem: ReactNode;
  readonly onSeen: (commandId: string) => void;
  readonly onSignOut: () => void;
};

export function TerminalSignedIn({ pairing, staff, offline, problem, onSeen, onSignOut }: TerminalSignedInProps) {
  const till = useSuspenseTerminalTill();
  const account = (
    <>
      <h1 className="sr-only">{staff.name} is signed in</h1>
      <TerminalSyncStatus queue={till.queue} offline={offline} onSeen={onSeen} />
      <TerminalAccountMenu
        name={staff.name}
        place={`${pairing.store.name} · ${pairing.terminal.code}`}
        onSignOut={onSignOut}
      />
    </>
  );

  if (till.copy !== null) {
    return (
      <TerminalSell
        key={staff.id}
        pairing={pairing}
        staffId={staff.id}
        copy={till.copy}
        queued={till.queue}
        account={account}
        problem={problem}
      />
    );
  }

  return (
    <TerminalScreen account={account} problem={problem}>
      <Empty role="status" className="m-6">
        This terminal has no terminal copy yet. Connect to the network to download it.
      </Empty>
    </TerminalScreen>
  );
}
