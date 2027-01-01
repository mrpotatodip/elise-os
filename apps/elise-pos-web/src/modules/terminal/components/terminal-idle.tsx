import type { PairedTerminal, TerminalStaffListItem } from "@repo/contracts";

import { Button } from "#/components/ui/button";

import { TerminalColumn } from "./terminal-column.tsx";
import { TerminalHeader } from "./terminal-header.tsx";
import { TerminalStaffPin } from "./terminal-staff-pin.tsx";

export type TerminalIdleProps = {
  readonly pairing: PairedTerminal;
  readonly staff: TerminalStaffListItem;
  readonly offline: boolean;
  readonly onReturn: () => void;
  readonly onSignOut: () => void;
};

// -----
// What an idle terminal shows in place of the signed-in screen.
// -----
export function TerminalIdle({ pairing, staff, offline, onReturn, onSignOut }: TerminalIdleProps) {
  return (
    <section className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-6 p-[max(1.5rem,env(safe-area-inset-bottom))]">
      <TerminalHeader pairing={pairing} offline={offline} />
      <TerminalColumn className="flex flex-1 flex-col gap-10">
        <div className="my-auto space-y-6">
          <TerminalStaffPin
            pairing={pairing}
            staff={staff}
            title={`Still there, ${staff.name}?`}
            question="Enter your staff PIN to carry on where you were."
            onSignedIn={onReturn}
          />
        </div>
        <Button variant="ghost" size="compact" onClick={onSignOut}>
          I’m someone else
        </Button>
      </TerminalColumn>
    </section>
  );
}
