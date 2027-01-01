import { Activity } from "react";

import { useTerminalIdle } from "../hooks/use-terminal-idle.ts";
import { TerminalIdle } from "./terminal-idle.tsx";
import { TerminalSignedIn, type TerminalSignedInProps } from "./terminal-signed-in.tsx";

export type TerminalSessionProps = TerminalSignedInProps & {
  // -----
  // The last touch or key press, and what a staff PIN entered again records.
  // -----
  readonly activeAt: number;
  readonly onReturn: () => void;
};

// -----
// One staff session on the screen. While it is idle the signed-in screen is
// hidden, not removed, so a half-filled form is still there afterwards. Hidden
// includes its dialogs and menus, for the eye, the keyboard and a screen reader.
// -----
export function TerminalSession({ activeAt, onReturn, ...props }: TerminalSessionProps) {
  const { pairing, staff, offline, onSignOut } = props;
  const { idle, restart } = useTerminalIdle(staff.id, activeAt);
  const carryOn = () => {
    onReturn();
    restart();
  };
  return (
    <>
      <Activity mode={idle ? "hidden" : "visible"}>
        <TerminalSignedIn {...props} />
      </Activity>
      {idle ? (
        <TerminalIdle pairing={pairing} staff={staff} offline={offline} onReturn={carryOn} onSignOut={onSignOut} />
      ) : null}
    </>
  );
}
