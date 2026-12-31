import type { ComponentProps } from "react";

import { cn } from "#/lib/cn";

export type SelectProps = ComponentProps<"select"> & { readonly density?: "touch" | "compact" };

export function Select({ className, density = "touch", ...props }: SelectProps) {
  return (
    <select
      className={cn(
        "min-h-12 w-full rounded-lg border border-border bg-card px-4 text-base focus-visible:outline-2 focus-visible:outline-ring",
        density === "compact" && "min-h-9 border-input bg-background/60 px-3 text-sm shadow-control",
        className,
      )}
      {...props}
    />
  );
}
