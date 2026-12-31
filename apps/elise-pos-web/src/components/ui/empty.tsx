import type { ComponentProps } from "react";

import { cn } from "#/lib/cn";

export function Empty({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="empty"
      className={cn(
        "flex min-w-0 flex-col items-center gap-2 text-balance rounded-xl border border-dashed px-5 py-8 text-center text-sm text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}
