import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";

import { useTerminalActions } from "../hooks/use-terminal-actions.ts";

export type TerminalUnpairedProps = { readonly unsent: number };

export function TerminalUnpaired({ unsent }: TerminalUnpairedProps) {
  const { forget } = useTerminalActions();
  return (
    <div className="space-y-4 text-center">
      <h1 className="text-3xl font-bold">This terminal is no longer paired</h1>
      <p>A manager revoked it. Ask for a new pairing code, then pair this device again.</p>
      {unsent === 0 ? null : (
        <Alert variant="destructive">
          This device still holds actions that were never sent. Show the list below to a manager: the device cannot be
          paired again while it holds them.
        </Alert>
      )}
      <Button disabled={unsent > 0 || forget.isPending} onClick={() => forget.mutate()}>
        Pair again
      </Button>
    </div>
  );
}
