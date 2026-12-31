import type { PairedTerminal } from "@repo/contracts";

export type TerminalHeaderProps = { readonly pairing: PairedTerminal };

export function TerminalHeader({ pairing }: TerminalHeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-center gap-x-1.5 pt-4 text-sm text-muted-foreground">
      <span>{pairing.store.name}</span>
      <span aria-hidden>·</span>
      <span className="tabular-nums">{pairing.terminal.code}</span>
    </header>
  );
}
