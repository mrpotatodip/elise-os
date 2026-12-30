import type { StaffSession } from "@repo/contracts";

import { Button } from "#/components/ui/button";

export type TerminalSignedInProps = { readonly session: StaffSession; readonly onSignOut: () => void };

export function TerminalSignedIn({ session, onSignOut }: TerminalSignedInProps) {
  return (
    <div className="space-y-5 text-center">
      <h1 className="text-3xl font-bold">{session.staff.name} is signed in</h1>
      <p className="text-muted-foreground">Selling on this terminal is not built yet.</p>
      <Button variant="secondary" onClick={onSignOut}>
        Sign out
      </Button>
    </div>
  );
}
