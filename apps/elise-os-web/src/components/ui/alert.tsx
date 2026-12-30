import type { ComponentProps } from "react";

import { cn } from "#/lib/cn";

export type AlertProps = ComponentProps<"div">;

export function Alert({ className, ...props }: AlertProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex items-start gap-3 rounded-xl border border-status-danger/25 bg-status-danger-soft p-4 text-sm leading-relaxed text-status-danger",
        className,
      )}
      {...props}
    />
  );
}
