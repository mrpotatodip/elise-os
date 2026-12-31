import type { PairedTerminal, TerminalStaffListItem } from "@repo/contracts";
import { useState } from "react";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Skeleton } from "#/components/ui/skeleton";
import { cn } from "#/lib/cn";

import { useTerminalStaff } from "../hooks/use-terminal.ts";
import { useTerminalActions } from "../hooks/use-terminal-actions.ts";
import { useSuspenseTerminalTill } from "../hooks/use-terminal-till.ts";
import { initialsOf } from "../utils/terminal-initials.ts";
import { codeOf, isUnreachable, signInProblem } from "../utils/terminal-problems.ts";
import { TerminalLocked } from "./terminal-locked.tsx";
import { TerminalNewPin } from "./terminal-new-pin.tsx";
import { TerminalPinPad } from "./terminal-pin-pad.tsx";
import { TerminalUnpair } from "./terminal-unpair.tsx";
import { TerminalUnpaired } from "./terminal-unpaired.tsx";

export type TerminalSignInProps = {
  readonly pairing: PairedTerminal;
  readonly unsent: number;
  readonly onSignedIn: (staff: TerminalStaffListItem) => void;
};

export function TerminalSignIn({ pairing, unsent, onSignedIn }: TerminalSignInProps) {
  const staff = useTerminalStaff(pairing);
  // -----
  // With no connection, or no API, the names come from the terminal copy.
  // -----
  const held = useSuspenseTerminalTill().copy?.staff ?? [];
  const fromCopy = staff.error !== null && isUnreachable(staff.error) && held.length > 0;
  const members: readonly TerminalStaffListItem[] = fromCopy ? held : (staff.data ?? []);
  const [chosen, setChosen] = useState<TerminalStaffListItem | null>(null);
  const { signIn } = useTerminalActions();
  const leave = () => {
    signIn.reset();
    setChosen(null);
  };

  const revoked = [staff.error, signIn.error].some((error) => error !== null && codeOf(error) === "UNAUTHORIZED");
  if (revoked) return <TerminalUnpaired unsent={unsent} />;

  if (chosen === null) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight">Who is signing in?</h1>
        {staff.isPending ? (
          <div role="status" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <span className="sr-only">Loading staff…</span>
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </div>
        ) : null}
        {fromCopy ? <p role="status">No connection. Sign in with your staff PIN.</p> : null}
        {staff.error === null || fromCopy ? null : (
          <div className="space-y-3">
            <Alert variant="destructive">{staff.error.message}</Alert>
            <Button variant="outline" disabled={staff.isFetching} onClick={() => void staff.refetch()}>
              Try again
            </Button>
          </div>
        )}
        <ul className={cn("grid grid-cols-2 gap-3", members.length !== 2 && "sm:grid-cols-3")}>
          {members.map((member) => (
            <li key={member.id}>
              <Button
                variant="outline"
                size="tile"
                className="min-h-32 w-full gap-3 rounded-xl border-border"
                onClick={() => setChosen(member)}
              >
                <span
                  aria-hidden
                  className="grid size-12 place-items-center rounded-full bg-secondary text-base font-semibold"
                >
                  {initialsOf(member.name)}
                </span>
                {member.name}
              </Button>
            </li>
          ))}
        </ul>
        <TerminalUnpair unsent={unsent} />
      </div>
    );
  }

  if (signIn.error !== null && codeOf(signIn.error) === "PIN_NOT_SET") {
    return (
      <div className="space-y-5 text-center">
        <TerminalNewPin name={chosen.name} message={signIn.error.message} onDone={signIn.reset} />
        <Button variant="ghost" onClick={leave}>
          Someone else
        </Button>
      </div>
    );
  }

  if (signIn.error !== null && codeOf(signIn.error) === "PIN_LOCKED") {
    return (
      <div className="space-y-5 text-center">
        <TerminalLocked pairing={pairing} staff={chosen} onUnlocked={signIn.reset} />
        <Button variant="ghost" onClick={leave}>
          Someone else
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-5 text-center">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{chosen.name}</h1>
        <p className="text-muted-foreground">Enter your staff PIN.</p>
      </div>
      {signIn.error === null ? null : <Alert variant="destructive">{signInProblem(signIn.error, chosen.name)}</Alert>}
      {signIn.error !== null && codeOf(signIn.error) === "WRONG_PIN" ? (
        <p className="text-sm">Try again, or ask a manager to reset your PIN.</p>
      ) : null}
      <TerminalPinPad
        pending={signIn.isPending}
        onEdit={() => {
          if (signIn.error !== null) signIn.reset();
        }}
        onSubmit={(pin) => signIn.mutate({ pairing, staffId: chosen.id, pin }, { onSuccess: onSignedIn })}
      />
      <Button variant="ghost" onClick={leave}>
        Someone else
      </Button>
    </div>
  );
}
