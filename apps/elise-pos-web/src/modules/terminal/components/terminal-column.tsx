import type { ReactNode } from "react";

import { cn } from "#/lib/cn";

export type TerminalColumnProps = {
  readonly className?: string;
  readonly children: ReactNode;
};

// -----
// The centred column of every screen before signing in.
// -----
export function TerminalColumn({ className, children }: TerminalColumnProps) {
  return <div className={cn("mx-auto w-full max-w-md text-center text-balance", className)}>{children}</div>;
}
