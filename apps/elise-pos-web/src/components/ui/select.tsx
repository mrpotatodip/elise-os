import type { ComponentProps } from "react";

import { cn } from "#/lib/cn";

export type SelectProps = ComponentProps<"select">;

export function Select({ className, ...props }: SelectProps) {
  return (
    <select
      className={cn(
        "min-h-12 w-full rounded-lg border border-border bg-card px-4 text-base focus-visible:outline-2 focus-visible:outline-ring",
        className,
      )}
      {...props}
    />
  );
}
