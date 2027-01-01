import type { PairedTerminal, TerminalStaffListItem } from "@repo/contracts";
import { Users } from "lucide-react";
import { useState } from "react";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Empty } from "#/components/ui/empty";
import { Skeleton } from "#/components/ui/skeleton";
import { cn } from "#/lib/cn";

import { useTerminalStaff } from "../hooks/use-terminal.ts";
import { useSuspenseTerminalTill } from "../hooks/use-terminal-till.ts";
import { initialsOf } from "../utils/terminal-initials.ts";
import { codeOf, isUnreachable } from "../utils/terminal-problems.ts";
import { TerminalColumn } from "./terminal-column.tsx";
import { TerminalStaffPin } from "./terminal-staff-pin.tsx";
import { TerminalUnpair } from "./terminal-unpair.tsx";
import { TerminalUnpaired } from "./terminal-unpaired.tsx";

export type TerminalSignInProps = {
  readonly pairing: PairedTerminal;
  readonly unsent: number;
  // -----
  // Who a sync just signed out, by name.
  // -----
  readonly removed: string | null;
  readonly onSignedIn: (staff: TerminalStaffListItem) => void;
};

export function TerminalSignIn({ pairing, unsent, removed, onSignedIn }: TerminalSignInProps) {
  const staff = useTerminalStaff(pairing);
  // -----
  // With no connection, or no API, the names come from the terminal copy.
  // -----
  const held = useSuspenseTerminalTill().copy?.staff ?? [];
  const fromCopy = staff.error !== null && isUnreachable(staff.error) && held.length > 0;
  const members: readonly TerminalStaffListItem[] = fromCopy ? held : (staff.data ?? []);
  const [chosen, setChosen] = useState<TerminalStaffListItem | null>(null);

  // -----
  // A revoke that a PIN try finds out is marked on the device, and the screen
  // above shows it.
  // -----
  if (staff.error !== null && codeOf(staff.error) === "UNAUTHORIZED") return <TerminalUnpaired unsent={unsent} />;

  if (chosen === null) {
    return (
      <TerminalColumn className="flex flex-1 flex-col gap-10">
        <div className="flex flex-1 flex-col justify-center gap-6">
          {removed === null ? null : (
            <Alert variant="warning" role="status">
              {removed}, you were signed out because you can no longer sign in on this terminal. Ask a manager why.
            </Alert>
          )}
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
  return (
    <TerminalColumn className="flex flex-1 flex-col gap-10">
      <div className="my-auto space-y-6">
        <TerminalStaffPin
          key={chosen.id}
          pairing={pairing}
          staff={chosen}
          title={`Hi, ${chosen.name}`}
          question="What’s your staff PIN?"
          onSignedIn={onSignedIn}
        />
      </div>
      <Button variant="ghost" size="compact" onClick={() => setChosen(null)}>
        I’m someone else
      </Button>
    </TerminalColumn>
  );
}
