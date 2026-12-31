import { useState } from "react";

import { Alert } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";

import { useTerminalActions } from "../hooks/use-terminal-actions.ts";

export type TerminalUnpairProps = { readonly unsent: number };

export function TerminalUnpair({ unsent }: TerminalUnpairProps) {
  const { forget } = useTerminalActions();
  const [asking, setAsking] = useState(false);
  return (
    <div className="space-y-2">
      {asking && unsent === 0 ? (
        <>
          <p>A manager must make a new pairing code to use this device again.</p>
          <Button disabled={forget.isPending} onClick={() => forget.mutate()}>
            Yes, unpair
          </Button>
          <Button variant="ghost" onClick={() => setAsking(false)}>
            Keep it paired
          </Button>
        </>
      ) : (
        <Button variant="outline" className="text-[15px]" disabled={unsent > 0} onClick={() => setAsking(true)}>
          Unpair this terminal
        </Button>
      )}
      {unsent === 0 ? null : <p className="text-muted-foreground">Unpairing waits until every action is sent.</p>}
      {forget.error === null ? null : <Alert variant="destructive">{forget.error.message}</Alert>}
    </div>
  );
}
