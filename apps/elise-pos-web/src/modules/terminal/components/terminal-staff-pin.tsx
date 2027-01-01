import type { PairedTerminal, TerminalStaffListItem } from "@repo/contracts";

import { Alert } from "#/components/ui/alert";

import { useTerminalActions } from "../hooks/use-terminal-actions.ts";
import { codeOf, signInProblem } from "../utils/terminal-problems.ts";
import { TerminalLocked } from "./terminal-locked.tsx";
import { TerminalNewPin } from "./terminal-new-pin.tsx";
import { TerminalPinPad } from "./terminal-pin-pad.tsx";

export type TerminalStaffPinProps = {
  readonly pairing: PairedTerminal;
  readonly staff: TerminalStaffListItem;
  readonly title: string;
  readonly question: string;
  readonly onSignedIn: (staff: TerminalStaffListItem) => void;
};

// -----
// One staff member entering their staff PIN, with what stands in its way: a new
// PIN to be set, or the lock a manager opens.
// -----
export function TerminalStaffPin({ pairing, staff, title, question, onSignedIn }: TerminalStaffPinProps) {
  const { signIn } = useTerminalActions();

  if (signIn.error !== null && codeOf(signIn.error) === "PIN_NOT_SET") {
    return <TerminalNewPin name={staff.name} message={signIn.error.message} onDone={signIn.reset} />;
  }

  if (signIn.error !== null && codeOf(signIn.error) === "PIN_LOCKED") {
    return <TerminalLocked pairing={pairing} staff={staff} onUnlocked={signIn.reset} />;
  }

  return (
    <>
      <div className="space-y-2">
        <h1 className="text-3xl font-medium tracking-tight">{title}</h1>
        <p className="text-muted-foreground">{question}</p>
      </div>
      {signIn.error === null ? null : <Alert variant="destructive">{signInProblem(signIn.error, staff.name)}</Alert>}
      {signIn.error !== null && codeOf(signIn.error) === "WRONG_PIN" ? (
        <p className="text-sm">Give it another try, or ask a manager to reset your PIN.</p>
      ) : null}
      <TerminalPinPad
        pending={signIn.isPending}
        onEdit={() => {
          if (signIn.error !== null) signIn.reset();
        }}
        onSubmit={(pin) => signIn.mutate({ pairing, staffId: staff.id, pin }, { onSuccess: onSignedIn })}
      />
    </>
  );
}
