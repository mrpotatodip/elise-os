import { Activity } from "react";

import { useTerminalIdle } from "../hooks/use-terminal-idle.ts";
import { TerminalIdle } from "./terminal-idle.tsx";
import { TerminalSignedIn, type TerminalSignedInProps } from "./terminal-signed-in.tsx";

// -----
// One staff session on the screen. While it is idle the signed-in screen is
// hidden, not removed, so a half-filled form is still there afterwards. Hidden
// includes its dialogs and menus, for the eye, the keyboard and a screen reader.
// -----
export function TerminalSession(props: TerminalSignedInProps) {
  const { pairing, staff, offline, onSignOut } = props;
  const { idle, restart } = useTerminalIdle();
  return (
    <>
      <Activity mode={idle ? "hidden" : "visible"}>
        <TerminalSignedIn {...props} />
      </Activity>
      {idle ? (
        <TerminalIdle pairing={pairing} staff={staff} offline={offline} onReturn={restart} onSignOut={onSignOut} />
      ) : null}
    </>
  );
}
