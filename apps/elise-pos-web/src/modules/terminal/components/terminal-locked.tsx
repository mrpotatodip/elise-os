import type { PairedTerminal, TerminalStaffListItem } from "@repo/contracts";
import { useState } from "react";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";

import { useTerminalActions } from "../hooks/use-terminal-actions.ts";
import { useSuspenseTerminalTill } from "../hooks/use-terminal-till.ts";
import { UNLOCK_PERMISSION } from "../utils/terminal-sign-in.ts";
import { TerminalPinPad } from "./terminal-pin-pad.tsx";

export type TerminalLockedProps = {
  readonly pairing: PairedTerminal;
  readonly staff: TerminalStaffListItem;
  readonly onUnlocked: () => void;
};

export function TerminalLocked({ pairing, staff, onUnlocked }: TerminalLockedProps) {
  const [manager, setManager] = useState<TerminalStaffListItem | null>(null);
  const { unlock } = useTerminalActions();
  const members = useSuspenseTerminalTill().copy?.staff ?? [];
  const managers = members.filter((member) => member.id !== staff.id && member.permissions.includes(UNLOCK_PERMISSION));
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-medium tracking-tight">{staff.name} is locked</h1>
      <Alert variant="destructive">
        That was too many wrong PIN tries. Ask a manager to unlock you. This only works while we’re online.
      </Alert>
      {manager === null ? (
        <ul className="space-y-3">
          {managers.map((member) => (
            <li key={member.id}>
              <Button size="compact" onClick={() => setManager(member)}>
                Unlock as {member.name}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <p>{manager.name}, what’s your staff PIN?</p>
          {unlock.error === null ? null : <Alert variant="destructive">{unlock.error.message}</Alert>}
          <TerminalPinPad
            action="Unlock"
            pending={unlock.isPending}
            onEdit={() => {
              if (unlock.error !== null) unlock.reset();
            }}
            onSubmit={(pin) =>
              unlock.mutate({ pairing, staffId: staff.id, managerId: manager.id, pin }, { onSuccess: onUnlocked })
            }
          />
          <Button
            variant="ghost"
            size="compact"
            onClick={() => {
              unlock.reset();
              setManager(null);
            }}
          >
            Back
          </Button>
        </>
      )}
    </div>
  );
}
