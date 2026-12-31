import type { PairedTerminal } from "@repo/contracts";

export type TerminalHeaderProps = { readonly pairing: PairedTerminal };

export function TerminalHeader({ pairing }: TerminalHeaderProps) {
  return (
    <header className="flex items-center justify-between gap-4 border-b border-border pb-4">
      <p className="text-2xl font-bold">{pairing.store.name}</p>
      <p className="text-muted-foreground">
        Terminal <span className="font-mono font-semibold text-foreground">{pairing.terminal.code}</span>
      </p>
    </header>
  );
}
