import type { ReactNode } from "react";

import { cn } from "#/lib/cn";

export type TerminalScreenProps = {
  readonly toolbar?: ReactNode;
  readonly account: ReactNode;
  // -----
  // The screen has a panel on the right, as tall as the screen: the top bar is
  // in the first column, and the children place themselves in rows 1 and 2.
  // -----
  readonly panel?: boolean;
  readonly children: ReactNode;
};

// -----
// The signed-in frame: what the cashier does on the left of the top bar, who and
// how the terminal is doing on the right.
// -----
export function TerminalScreen({ toolbar, account, panel = false, children }: TerminalScreenProps) {
  return (
    <div
      className={cn(
        "flex h-dvh w-full flex-col",
        panel &&
          "lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_26rem]",
      )}
    >
      <header className="flex min-h-16 flex-wrap items-center border-b sm:gap-1 bg-card py-2 pr-4 pl-1 lg:row-start-1 lg:flex-nowrap xl:gap-2">
        {toolbar}
        <div className="ml-auto flex items-center md:gap-1">{account}</div>
      </header>
      {children}
    </div>
  );
}
