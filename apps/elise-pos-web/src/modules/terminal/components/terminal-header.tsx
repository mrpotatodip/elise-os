import type { PairedTerminal } from "@repo/contracts";

import { Badge } from "#/components/ui/badge";

export type TerminalHeaderProps = {
  readonly pairing: PairedTerminal;
  // -----
  // The last sync failed, whether the connection is down or the server refused.
  // Null shows no status, for a terminal that is no longer paired.
  // -----
  readonly offline: boolean | null;
};

export function TerminalHeader({ pairing, offline }: TerminalHeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-center gap-x-1.5 pt-4 text-sm text-muted-foreground">
      <span>{pairing.store.name}</span>
      <span aria-hidden>·</span>
      <span className="tabular-nums">{pairing.terminal.code}</span>
      {offline === null ? null : (
        <Badge role="status" variant={offline ? "warning" : "success"} className="ml-1.5">
          <span aria-hidden className="size-2 rounded-full bg-current" />
          {offline ? "Offline" : "Online"}
        </Badge>
      )}
    </header>
  );
}
