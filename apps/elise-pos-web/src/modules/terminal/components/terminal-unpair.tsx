import { useState } from "react";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";

import { useTerminalActions } from "../hooks/use-terminal-actions.ts";

export type TerminalUnpairProps = { readonly unsent: number };

export function TerminalUnpair({ unsent }: TerminalUnpairProps) {
  const { forget } = useTerminalActions();
  const [asking, setAsking] = useState(false);
  return (
    <div className="space-y-2 text-center">
      {asking && unsent === 0 ? (
        <>
          <p className="text-sm text-muted-foreground">
            Are you sure? You’ll need a new pairing code from a manager to use this device again.
          </p>
          <div className="space-y-2">
            <Button variant="ghost" size="compact" onClick={() => setAsking(false)}>
              Keep it paired
            </Button>
            <Button variant="destructive" size="compact" disabled={forget.isPending} onClick={() => forget.mutate()}>
              Yes, unpair
            </Button>
          </div>
        </>
      ) : (
        <Button variant="ghost" size="compact" disabled={unsent > 0} onClick={() => setAsking(true)}>
          Unpair this terminal
        </Button>
      )}
      {unsent === 0 ? null : <p className="text-sm text-muted-foreground">You can unpair once every action is sent.</p>}
      {forget.error === null ? null : <Alert variant="destructive">{forget.error.message}</Alert>}
    </div>
  );
}
