import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";

import { useTerminalActions } from "../hooks/use-terminal-actions.ts";
import { TerminalColumn } from "./terminal-column.tsx";

export type TerminalUnpairedProps = { readonly unsent: number };

export function TerminalUnpaired({ unsent }: TerminalUnpairedProps) {
  const { forget } = useTerminalActions();
  return (
    <TerminalColumn className="my-auto space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-medium tracking-tight">This terminal is no longer paired</h1>
        <p className="text-muted-foreground">
          A manager revoked it. Ask them for a new pairing code, then you can pair this device again.
        </p>
      </div>
      {unsent === 0 ? null : (
        <Alert variant="destructive">
          This device still holds actions that were never sent. Show the list below to a manager: the device cannot be
          paired again while it holds them.
        </Alert>
      )}
      <Button size="compact" disabled={unsent > 0 || forget.isPending} onClick={() => forget.mutate()}>
        Pair again
      </Button>
    </TerminalColumn>
  );
}
