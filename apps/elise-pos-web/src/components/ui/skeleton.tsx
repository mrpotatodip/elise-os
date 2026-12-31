import type { ComponentProps } from "react";

import { cn } from "#/lib/cn";

export function Skeleton({ className, ...props }: ComponentProps<"span">) {
  return (
    <span aria-hidden data-slot="skeleton" className={cn("block rounded-lg bg-foreground/10", className)} {...props} />
  );
}
