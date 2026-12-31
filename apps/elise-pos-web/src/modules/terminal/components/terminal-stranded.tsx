import { Alert } from "#/components/ui/alert";

import { useSuspenseTerminalTill } from "../hooks/use-terminal-till.ts";
import { TerminalActions } from "./terminal-actions.tsx";
import { TerminalColumn } from "./terminal-column.tsx";

export function TerminalStranded() {
  const { queue } = useSuspenseTerminalTill();
  return (
    <TerminalColumn className="space-y-6">
      <h1 className="text-3xl font-medium tracking-tight">We can’t read this terminal’s pairing</h1>
      <Alert variant="destructive">
        Some actions on this device were never sent. Please show the list below to a manager. You can’t pair again until
        they’re sorted.
      </Alert>
      {queue.length === 0 ? null : (
        <div className="text-left text-wrap">
          <TerminalActions queue={queue} onSeen={null} />
        </div>
      )}
    </TerminalColumn>
  );
}
