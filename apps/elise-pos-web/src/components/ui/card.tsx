import type { ComponentProps } from "react";

import { cn } from "#/lib/cn";

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="card" className={cn("rounded-xl border bg-card p-4 shadow-card", className)} {...props} />;
}
