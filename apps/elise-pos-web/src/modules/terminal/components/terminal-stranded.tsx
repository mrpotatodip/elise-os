import { Alert } from "#/components/ui/alert";

import { useSuspenseTerminalTill } from "../hooks/use-terminal-till.ts";
import { TerminalActions } from "./terminal-actions.tsx";

export function TerminalStranded() {
  const { queue } = useSuspenseTerminalTill();
  return (
    <section className="w-full max-w-2xl space-y-6">
      <div className="space-y-3">
        <h1 className="text-3xl font-bold">This terminal cannot read its pairing</h1>
        <Alert variant="destructive">
          This device still holds actions that were never sent. Show the list below to a manager: the device cannot be
          paired again while it holds them.
        </Alert>
      </div>
      {queue.length === 0 ? null : <TerminalActions queue={queue} onSeen={null} />}
    </section>
  );
}
