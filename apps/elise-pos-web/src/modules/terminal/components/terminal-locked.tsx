import type { PairedTerminal, TerminalStaffListItem } from "@repo/contracts";
import { useState } from "react";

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
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">{staff.name} is locked</h1>
      <p role="alert">
        Too many wrong staff PIN tries. A manager can unlock them while this terminal is connected to the network.
      </p>
      {manager === null ? (
        <ul className="grid grid-cols-2 gap-3">
          {managers.map((member) => (
            <li key={member.id}>
              <Button variant="secondary" className="w-full" onClick={() => setManager(member)}>
                Unlock as {member.name}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <p>{manager.name}, enter your staff PIN.</p>
          {unlock.error === null ? null : (
            <p role="alert" className="font-medium text-destructive">
              {unlock.error.message}
            </p>
          )}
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
