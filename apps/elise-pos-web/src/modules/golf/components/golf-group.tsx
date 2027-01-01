import type { ReactNode } from "react";

import { cn } from "#/lib/cn";

export type GolfGroupProps = {
  readonly title: string;
  readonly description: string;
  readonly className?: string;
  readonly children: ReactNode;
};

// -----
// A titled card of the front desk, with a line that says what to do in it.
// -----
export function GolfGroup({ title, description, className, children }: GolfGroupProps) {
  return (
    <section
      aria-label={title}
      className={cn("flex-1 space-y-6 rounded-xl border bg-card p-5 shadow-control", className)}
    >
      <div className="space-y-2">
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  );
}
