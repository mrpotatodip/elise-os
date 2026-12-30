import { Button } from "#/components/ui/button";

import { useTerminalActions } from "../hooks/use-terminal-actions.ts";

export function TerminalUnpaired() {
  const { forget } = useTerminalActions();
  return (
    <div className="space-y-4 text-center">
      <h1 className="text-3xl font-bold">This terminal is no longer paired</h1>
      <p>A manager revoked it. Ask for a new pairing code, then pair this device again.</p>
      <Button disabled={forget.isPending} onClick={() => forget.mutate()}>
        Pair again
      </Button>
    </div>
  );
}
