import type { PairedTerminal, TerminalStaffListItem } from "@repo/contracts";
import { Users } from "lucide-react";
import { type ReactNode, useState } from "react";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Empty } from "#/components/ui/empty";
import { Skeleton } from "#/components/ui/skeleton";
import { cn } from "#/lib/cn";

import { useTerminalStaff } from "../hooks/use-terminal.ts";
import { useTerminalActions } from "../hooks/use-terminal-actions.ts";
import { useSuspenseTerminalTill } from "../hooks/use-terminal-till.ts";
import { initialsOf } from "../utils/terminal-initials.ts";
import { codeOf, isUnreachable, signInProblem } from "../utils/terminal-problems.ts";
import { TerminalColumn } from "./terminal-column.tsx";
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
      <TerminalColumn className="flex flex-1 flex-col gap-10">
        <div className="flex flex-1 flex-col justify-center gap-6">
          <h1 className="text-3xl font-medium tracking-tight">Hi there, who’s signing in?</h1>
          {staff.isPending ? (
            <div role="status" className="flex flex-wrap justify-center gap-8">
              <span className="sr-only">Loading staff…</span>
              <Skeleton className="size-24 rounded-full" />
              <Skeleton className="size-24 rounded-full" />
              <Skeleton className="size-24 rounded-full" />
            </div>
          ) : null}
          {fromCopy ? <p role="status">We’re offline, but you can still sign in with your staff PIN.</p> : null}
          {staff.error === null || fromCopy ? null : (
            <div className="space-y-6">
              <Alert variant="destructive">{staff.error.message}</Alert>
              <Button size="compact" disabled={staff.isFetching} onClick={() => void staff.refetch()}>
                Try again
              </Button>
            </div>
          )}
          {staff.isSuccess && members.length === 0 ? (
            <Empty icon={Users}>
              Nobody can sign in here yet. Ask a manager to set your staff PIN in the dashboard.
            </Empty>
          ) : null}
          {members.length === 0 ? null : (
            // -----
            // Three to a row, and four names make two rows of two.
            // -----
            <ul
              className={cn(
                "mx-auto flex flex-wrap justify-center gap-8",
                members.length === 4 ? "max-w-72" : "max-w-md",
              )}
            >
              {members.map((member) => (
                <li key={member.id}>
                  <Button
                    variant="ghost"
                    size="tile"
                    className="group w-32 gap-4 rounded-xl px-0 text-foreground hover:bg-transparent active:bg-transparent"
                    onClick={() => setChosen(member)}
                  >
                    <span
                      aria-hidden
                      className="grid size-24 place-items-center rounded-full bg-card text-2xl font-medium shadow-card transition-transform duration-150 ease-out group-active:scale-95 motion-reduce:transition-none"
                    >
                      {initialsOf(member.name)}
                    </span>
                    <span className="w-full truncate" title={member.name}>
                      {member.name}
                    </span>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <TerminalUnpair unsent={unsent} />
      </TerminalColumn>
    );
  }

  // -----
  // The way out sits at the foot of the screen, where unpairing is on the list of staff.
  // -----
  const staged = (content: ReactNode) => (
    <TerminalColumn className="flex flex-1 flex-col gap-10">
      <div className="my-auto space-y-6">{content}</div>
      <Button variant="ghost" size="compact" onClick={leave}>
        I’m someone else
      </Button>
    </TerminalColumn>
  );

  if (signIn.error !== null && codeOf(signIn.error) === "PIN_NOT_SET") {
    return staged(<TerminalNewPin name={chosen.name} message={signIn.error.message} onDone={signIn.reset} />);
  }

  if (signIn.error !== null && codeOf(signIn.error) === "PIN_LOCKED") {
    return staged(<TerminalLocked pairing={pairing} staff={chosen} onUnlocked={signIn.reset} />);
  }

  return staged(
    <>
      <div className="space-y-2">
        <h1 className="text-3xl font-medium tracking-tight">Hi, {chosen.name}</h1>
        <p className="text-muted-foreground">What’s your staff PIN?</p>
      </div>
      {signIn.error === null ? null : <Alert variant="destructive">{signInProblem(signIn.error, chosen.name)}</Alert>}
      {signIn.error !== null && codeOf(signIn.error) === "WRONG_PIN" ? (
        <p className="text-sm">Give it another try, or ask a manager to reset your PIN.</p>
      ) : null}
      <TerminalPinPad
        pending={signIn.isPending}
        onEdit={() => {
          if (signIn.error !== null) signIn.reset();
        }}
        onSubmit={(pin) => signIn.mutate({ pairing, staffId: chosen.id, pin }, { onSuccess: onSignedIn })}
      />
    </>,
  );
}
