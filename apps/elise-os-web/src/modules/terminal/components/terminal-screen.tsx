import type { ReactNode } from "react";

export type TerminalScreenProps = {
  readonly toolbar?: ReactNode;
  readonly account: ReactNode;
  readonly problem: ReactNode;
  readonly children: ReactNode;
};

// -----
// The signed-in frame: what the cashier does on the left of the top bar, who and
// how the terminal is doing on the right.
// -----
export function TerminalScreen({ toolbar, account, problem, children }: TerminalScreenProps) {
  return (
    <div className="flex h-dvh w-full flex-col">
      <header className="flex min-h-[4.5rem] flex-wrap items-center gap-3 border-b bg-card px-5 py-2">
        {toolbar}
        <div className="ml-auto flex items-center gap-4">{account}</div>
      </header>
      {problem}
      {children}
    </div>
  );
}
